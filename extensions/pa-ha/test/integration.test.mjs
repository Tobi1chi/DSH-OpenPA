import assert from "node:assert/strict";
import { mkdtempDisposableSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "node:test";
import { Context } from "@deepseek-ai/cordis";
import { createUserMessage, LlmAdapter, ToolCallId } from "@deepseek-ai/dsh-llm";
import { SessionId } from "@deepseek-ai/dsh-session";
import * as sense from "@pa-sense/dsh";
import { dataDirectory, writeHaConfig } from "../src/config.mjs";
import { startFakeHa } from "./support/fake-ha.mjs";

const repo = resolve(import.meta.dirname, "../../..");
const pluginUrl = new URL("../plugin.mjs", import.meta.url).href;
const plugin = () => import(pluginUrl);
const lamp = "pa_ext_ha_light";
const shell = command => ({ name: "shell", args: { description: "offline check", command } });
const text = request => JSON.stringify(request.messages.map(message => message.content));

async function waitFor(predicate, timeout = 5000) {
  const deadline = Date.now() + timeout;
  for (;;) {
    if (await predicate()) return true;
    if (Date.now() >= deadline) return false;
    await new Promise(resolve => setTimeout(resolve, 20));
  }
}

async function fixture(t, { server, grants = [], configure = true, control = ["light.study"] }) {
  const home = mkdtempDisposableSync(join(tmpdir(), "pa-ha-integration-"));
  const dir = home.path;
  if (configure) {
    writeHaConfig(dataDirectory(dir), {
      url: server.url,
      entities: ["light.study", "sensor.temp"],
      control,
      confirmTimeoutMs: 200,
      confirmPollMs: 10,
      requestTimeoutMs: 1000,
      reconnect: { minDelayMs: 30, maxDelayMs: 120 },
    }, server.token);
  }
  const ctx = new Context();
  const originalHome = process.env.HOME;
  const originalGetuid = process.getuid;
  process.env.HOME = dir;
  // Keep the per-run shell channel socket inside the writable temp directory
  // when /run/user/<uid> is mounted read-only by the test sandbox.
  process.getuid = () => 2147483647;
  t.after(async () => {
    await ctx.fiber.dispose();
    process.env.HOME = originalHome;
    process.getuid = originalGetuid;
    home.remove();
  });
  const realFetch = globalThis.fetch;
  t.mock.method(globalThis, "fetch", async (input, init) => {
    const url = String(input?.url ?? input);
    if (url.startsWith("http://127.0.0.1:")) return realFetch(input, init);
    throw Error("offline");
  });
  const { installHost } = await import(pathToFileURL(join(repo, "packages/shell/test/host.ts")).href);
  await installHost(ctx);
  for (const name of ["fs-local", "subprocess-local", "bash-local", "shell-env", "working-directory", "tool-bash", "skill", "tool-skill"]) {
    const mod = await import(`@deepseek-ai/dsh-${name}`);
    await ctx.plugin(mod.default ?? mod).await();
  }
  await ctx.plugin(sense, { dataDir: dir }).await();
  const events = [];
  ctx.provide("paAgentmsg", {
    async publish(event) { events.push(event); return { accepted: true, duplicate: false }; },
  });
  const { installCli } = await import(pathToFileURL(join(repo, "packages/shell/src/cli.ts")).href);
  await ctx.plugin({ inject: ["tools", "agents", "llm"], apply(scope) {
    installCli(scope, { extensionTools: grants, shellPath: "/bin/bash" });
  } }).await();
  ctx.provide("paCognition", { prepare: () => ({ batch: "one" }), inherit: () => () => {} });

  const requests = [], plan = [], results = [];
  ctx.on("session/event", (_, event) => {
    if (event.type === "tool/result") {
      results.push(event.data.message.content.map(block => block.type === "text" ? block.text : "").join("\n"));
    }
  });
  class Recorder extends LlmAdapter {
    async *stream(request) {
      requests.push(request);
      const next = plan.shift();
      if (next) {
        yield { type: "block-start", index: 0, blockType: "tool-call" };
        yield { type: "block-end", index: 0, block: {
          type: "tool-call", id: ToolCallId(`s${requests.length}`), name: next.name, arguments: JSON.stringify(next.args),
        } };
        yield { type: "finish", reason: { kind: "tool-calls" } };
      } else {
        yield { type: "block-start", index: 0, blockType: "text" };
        yield { type: "block-end", index: 0, block: { type: "text", text: "ok" } };
        yield { type: "finish", reason: { kind: "stop" } };
      }
    }
  }
  ctx.llm.registerAdapter(["fake"], new Recorder());
  const agentOptions = { provider: "fake", model: "offline" };
  const original = process.env.PA_DATA_DIR;
  process.env.PA_DATA_DIR = dir;
  let agent;
  try {
    ({ agent } = await ctx.agents.create({
      sessionId: SessionId("pa-main"), agentOptions, meta: { cwd: dir },
      setup(scope) { scope.tools.restrict({ allow: ["source_list", "source_read", "source_search", "bash"] }); },
    }));
  } finally {
    if (original === undefined) delete process.env.PA_DATA_DIR;
    else process.env.PA_DATA_DIR = original;
  }
  async function send(line, steps = []) {
    const start = requests.length, offset = results.length;
    plan.push(...steps);
    agent.steer(createUserMessage({ source: { kind: "user" }, content: [{ type: "text", text: line }] }));
    await agent.whenIdle();
    assert.equal(plan.length, 0);
    assert.ok(requests.length > start, "no dispatch");
    return { request: requests[start], outputs: results.slice(offset), steps: requests.slice(start) };
  }
  async function loadPlugin() {
    const fiber = ctx.plugin(await plugin(), { dataDir: dir });
    await fiber.await();
    return fiber;
  }
  const connected = () => waitFor(async () => {
    const list = await ctx.paSense.list();
    return list.some(source => source.id === "ha" && source.status === "connected");
  });
  return { ctx, agent, events, send, loadPlugin, connected, dir, requests, results };
}

test("unconfigured or wrong grants hide pa ha and keep light control denied", async t => {
  const server = await startFakeHa();
  t.after(() => server.close());
  const app = await fixture(t, { server, grants: [] });
  const pluginFiber = await app.loadPlugin();
  t.after(() => pluginFiber.dispose());
  assert.ok(await app.connected(), "source never connected");

  const { request, outputs } = await app.send("只读查看", [
    shell("pa --help"),
    shell("pa ha light '{\"on\":true}'; echo status=$?"),
    shell("pa sense list"),
    shell("pa sense read '{\"ref\":\"ha:light.study\"}'"),
  ]);
  const [help, denied, list, read] = outputs;
  assert.doesNotMatch(help, /pa ha\b/);
  assert.match(denied, /status=3/);
  assert.match(list, /Home Assistant/);
  assert.match(read, /light\.study/);
  assert.match(read, /已关/);
  assert.equal(server.serviceCalls.length, 0);
  assert.equal(app.events.length, 0);
  assert.doesNotMatch(text(request), /pa_ext_ha_light|pa ha light|令牌|test-token/);
});

test("authorized light control confirms readback, recovers reconnects, reports failures, and unloads cleanly", async t => {
  const server = await startFakeHa();
  t.after(() => server.close());
  const app = await fixture(t, { server, grants: [lamp] });
  const pluginFiber = await app.loadPlugin();
  t.after(() => pluginFiber.dispose());
  assert.ok(await app.connected(), "source never connected");

  const first = await app.send("控制书房灯", [
    shell("pa --help"),
    shell("pa ha --help"),
    shell("pa ha light --help"),
    shell("pa sense list"),
    shell("pa ha light '{\"on\":true}'"),
    shell("pa ha light '{\"on\":true}'"),
    shell("pa sense read '{\"ref\":\"ha:light.study\"}'"),
    shell("pa ha light '{\"on\":true,\"entity_id\":\"light.other\"}'; echo status=$?"),
  ]);
  const [rootHelp, groupHelp, lightHelp, list, on, repeat, read, forbidden] = first.outputs;
  assert.match(rootHelp, /pa ha\b/);
  assert.doesNotMatch(rootHelp, /pa ha light/);
  assert.match(groupHelp, /pa ha light/);
  assert.match(lightHelp, /boolean/);
  assert.match(lightHelp, /entity_id/);
  assert.match(lightHelp, /light\.study/);
  assert.doesNotMatch(rootHelp + groupHelp + lightHelp, /test-token|synthetic/);
  assert.match(list, /Home Assistant/);
  assert.match(on, /"changed":true/);
  assert.match(on, /"entity_id":"light\.study"/);
  assert.match(on, /"on":true/);
  assert.match(on, /"confirmed":true/);
  assert.match(repeat, /"changed":false/);
  assert.match(read, /已开/);
  assert.notEqual(forbidden.includes("status=0"), true);
  assert.equal(server.serviceCalls.length, 1, "forbidden entity must not reach HA");
  assert.equal(server.serviceCalls[0].entity_id, "light.study");
  assert.ok(await waitFor(() => app.events.length === 1), "no Sense change event");
  assert.equal(app.events[0].kind, "sense.ha.changed");
  assert.equal(app.events[0].data.entity_id, "light.study");
  assert.equal(app.events[0].data.on, true);
  assert.equal(app.events[0].observation, true);
  const eventRef = app.events[0].refs[0];
  assert.match(eventRef, /^ha:event:light\.study:/);
  const reread = await app.send("回查事件", [shell(`pa sense read '${JSON.stringify({ ref: eventRef })}'`)]);
  assert.match(reread.outputs[0], /已开/);

  // Hostile entity fields must not bypass authorization or leak the token.
  assert.ok(!JSON.stringify(first.outputs).includes("test-token"));

  // Disconnect, change state while offline, then reconnect: one recovered event.
  server.setState("light.study", "off", { broadcast: false });
  server.dropConnections();
  assert.ok(await waitFor(() => app.events.length === 2), "missed change was not recovered");
  assert.equal(app.events[1].data.on, false);
  assert.ok(await waitFor(() => server.readyConnections() >= 1));
  server.broadcastCurrent("light.study");
  await new Promise(resolve => setTimeout(resolve, 150));
  assert.equal(app.events.length, 2, "duplicate state event was emitted");
  const offRead = await app.send("确认重连后状态", [shell("pa sense read '{\"ref\":\"ha:light.study\"}'")]);
  assert.match(offRead.outputs[0], /已关/);

  // Service failure and readback timeout both surface as explicit command failures.
  server.failNextServiceStatus = 500;
  const failedService = await app.send("服务失败", [shell("pa ha light '{\"on\":true}'; echo status=$?")]);
  assert.match(failedService.outputs[0], /HTTP 500/);
  assert.doesNotMatch(failedService.outputs[0], /"confirmed":true/);
  assert.notEqual(failedService.outputs[0].includes("status=0"), true);
  server.ignoreNextService = true;
  const failedReadback = await app.send("回读超时", [shell("pa ha light '{\"on\":true}'; echo status=$?")]);
  assert.match(failedReadback.outputs[0], /回读确认超时/);
  assert.notEqual(failedReadback.outputs[0].includes("status=0"), true);
  assert.equal(server.state("light.study").state, "off");
  assert.equal(app.events.length, 2);

  // Unload removes the command tree, source, socket and reconnect timers.
  const totalBeforeUnload = server.wsTotalConnections;
  await pluginFiber.dispose();
  assert.ok(await waitFor(() => server.readyConnections() === 0), "plugin socket stayed open after unload");
  const gone = await app.send("卸载", [
    shell("pa --help"),
    shell("pa ha light --help; echo denied=$?; pa sense list"),
    shell("pa sense read '{\"ref\":\"ha:light.study\"}'; echo readdenied=$?"),
  ]);
  assert.doesNotMatch(gone.outputs[0], /pa ha\b/);
  assert.match(gone.outputs[1], /denied=3/);
  assert.doesNotMatch(gone.outputs[1], /Home Assistant/);
  assert.doesNotMatch(gone.outputs[2], /已关|已开/);
  server.setState("light.study", "on");
  await new Promise(resolve => setTimeout(resolve, 150));
  assert.equal(server.wsTotalConnections, totalBeforeUnload, "plugin reconnected after unload");
  assert.equal(app.events.length, 2);

  // Reload obtains fresh bindings and works again.
  server.setState("light.study", "off");
  const reloaded = await app.loadPlugin();
  t.after(() => reloaded.dispose());
  assert.ok(await app.connected(), "reloaded source never connected");
  const again = await app.send("重载后控制", [shell("pa ha light '{\"on\":true}'")]);
  assert.match(again.outputs[0], /"changed":true/);
  assert.match(again.outputs[0], /"confirmed":true/);
  assert.ok(await waitFor(() => app.events.length === 3));
  await reloaded.dispose();
});

test("missing configuration and rejected credentials give feedback without leaking the token", async t => {
  const server = await startFakeHa({ rejectAuth: true });
  t.after(() => server.close());
  const app = await fixture(t, { server, grants: [lamp], configure: false });
  let pluginFiber = await app.loadPlugin();
  assert.ok(await waitFor(async () => {
    const source = (await app.ctx.paSense.list()).find(item => item.id === "ha");
    return source?.status === "needs-config";
  }), "missing config status was not exposed");
  const missingSource = (await app.ctx.paSense.list()).find(item => item.id === "ha");
  assert.match(missingSource.detail, /尚未配置/);
  const missing = await app.send("未配置", [
    shell("pa --help"),
    shell("pa ha light '{\"on\":true}'; echo status=$?"),
  ]);
  assert.doesNotMatch(missing.outputs[0], /pa ha\b/);
  assert.match(missing.outputs[1], /status=3/);
  await pluginFiber.dispose();

  writeHaConfig(dataDirectory(app.dir), {
    url: server.url,
    entities: ["light.study"],
    control: ["light.study"],
    confirmTimeoutMs: 200,
    confirmPollMs: 10,
    requestTimeoutMs: 1000,
    reconnect: { minDelayMs: 30, maxDelayMs: 120 },
  }, server.token);
  pluginFiber = await app.loadPlugin();
  t.after(() => pluginFiber.dispose());
  assert.ok(await waitFor(async () => {
    const source = (await app.ctx.paSense.list()).find(item => item.id === "ha");
    return source?.status === "failed" && /认证失败/.test(source.detail ?? "");
  }), "auth failure status was not exposed");
  const failedSource = (await app.ctx.paSense.list()).find(item => item.id === "ha");
  assert.ok(!JSON.stringify(failedSource).includes(server.token));
  const failed = await app.send("认证失败", [
    shell("pa --help"),
    shell("pa ha light '{\"on\":true}'; echo status=$?"),
  ]);
  assert.match(failed.outputs[0], /pa ha\b/);
  assert.match(failed.outputs[1], /认证失败/);
  assert.notEqual(failed.outputs[1].includes("status=0"), true);
  assert.ok(!failed.outputs[1].includes(server.token));
  assert.equal(server.serviceCalls.length, 0);
});

test("unloading during the pre-control state query blocks the service call and fails the old command", async t => {
  const server = await startFakeHa();
  t.after(() => server.close());
  const app = await fixture(t, { server, grants: [lamp] });
  const pluginFiber = await app.loadPlugin();
  assert.ok(await app.connected(), "source never connected");

  const gate = server.holdNextStateGet();
  const pending = app.send("开灯前卸载", [shell("pa ha light '{\"on\":true}'; echo status=$?")]);
  await gate.started;
  await pluginFiber.dispose();
  gate.release();
  const result = await pending;
  const output = result.outputs[0];
  assert.doesNotMatch(output, /"confirmed":true|"changed":true/);
  assert.doesNotMatch(output, /status=0/);
  assert.match(output, /插件已停止|已停止|取消/);
  assert.equal(server.serviceCalls.length, 0, "service was requested after unload completed");
  assert.equal(server.state("light.study").state, "off");
  await new Promise(resolve => setTimeout(resolve, 100));
  assert.equal(app.events.length, 0);
});

test("removed entities are unavailable through Sense read, observe and old event refs", async t => {
  const server = await startFakeHa();
  t.after(() => server.close());
  const app = await fixture(t, { server, grants: [lamp] });
  const pluginFiber = await app.loadPlugin();
  t.after(() => pluginFiber.dispose());
  assert.ok(await app.connected(), "source never connected");

  server.setState("light.study", "on");
  assert.ok(await waitFor(() => app.events.length === 1), "state change event missing");
  const oldRef = app.events[0].refs[0];
  server.removeState("light.study");
  assert.ok(await waitFor(() => app.events.length === 2), "removal event missing");
  assert.equal(app.events[1].data.state, "unavailable");
  assert.equal(app.events[1].data.on, false);

  const { outputs } = await app.send("移除后读取", [
    shell(`pa sense read '${JSON.stringify({ ref: "ha:light.study" })}'`),
    shell(`pa sense read '${JSON.stringify({ ref: oldRef })}'`),
    shell("pa sense list"),
  ]);
  assert.match(outputs[0], /不可用/);
  assert.doesNotMatch(outputs[0], /已关/);
  assert.match(outputs[0], /"available":false/);
  assert.match(outputs[1], /已开/);
  assert.match(outputs[2], /unavailable/);

  server.notifyRemoval("light.study");
  await new Promise(resolve => setTimeout(resolve, 100));
  assert.equal(app.events.length, 2, "duplicate removal emitted another event");

  server.addState("light.study", "off", { attributes: { friendly_name: "书房灯" } });
  assert.ok(await waitFor(() => app.events.length === 3), "reappearance event missing");
  const again = await app.send("重新出现", [shell(`pa sense read '${JSON.stringify({ ref: "ha:light.study" })}'`)]);
  assert.match(again.outputs[0], /已关/);
  assert.match(again.outputs[0], /"removed":false/);
  assert.match(again.outputs[0], /"available":true/);
});

const catalog = {
  light: { turn_on: { target: {}, fields: { more: { fields: { brightness_pct: { selector: { number: { min: 0, max: 100, unit_of_measurement: "%" } } } } } }, sets: "on" } },
  climate: { set_temperature: { target: {}, fields: { temperature: { required: true, selector: { number: {} } } }, sets: "heat" } },
  weather: { get_forecasts: { name: "Get forecasts", fields: {}, response: { optional: false }, reply: { "weather.home": { forecast: ["晴"] } } } },
};
const notices = request => request.messages.flatMap(message => message.content)
  .filter(block => block.type === "text" && block.text.startsWith("【扩展命令】")).map(block => block.text);
const header = request => JSON.stringify({ tools: request.tools, system: request.messages.filter(message => message.role === "system") });

test("commands follow Home Assistant services in a running session under one subtree grant", async t => {
  const server = await startFakeHa({ services: catalog, translations: {
    "component.light.services.turn_on.name": "打开灯光", "component.light.services.turn_on.description": "打开一个或多个灯。",
    "component.light.services.turn_on.fields.brightness_pct.description": "亮度百分比。",
  }, entities: {
    "light.study": { state: "off", attributes: { friendly_name: "书房灯" } },
    "climate.study": { state: "off", attributes: { friendly_name: "书房空调" } },
    "sensor.temp": { state: "21.5", attributes: { friendly_name: "温度", unit_of_measurement: "°C" } },
  } });
  t.after(() => server.close());
  const app = await fixture(t, { server, grants: ["pa_ext_ha_*"], control: "all" });
  const fiber = await app.loadPlugin();
  assert.ok(await app.connected());
  const help = async words => (await app.send("帮助", [shell(`pa ${words} --help; echo status=$?`)])).outputs[0];
  const shows = (words, pattern, wanted = true) => waitFor(async () => pattern.test(await help(words)) === wanted);
  assert.ok(await shows("ha", /pa ha weather/));

  const first = await app.send("开灯", [
    shell("pa ha light --help"), shell("pa ha light turn-on --help"), shell("pa ha devices '{\"query\":\"书房\"}'"),
    shell("pa ha light turn-on '{\"entity_id\":\"light.study\",\"brightness_pct\":40}'"),
    shell("pa ha climate set-temperature '{\"entity_id\":\"climate.study\"}'; echo status=$?"),
    shell("pa ha climate set-temperature '{\"entity_id\":\"climate.study\",\"temperature\":90}'; echo status=$?"),
    shell("pa ha weather get-forecasts '{}'"),
  ]);
  const [group, usage, devices, on, missing, refused, forecast] = first.outputs;
  assert.match(group, /pa ha light turn-on {2}打开灯光/);
  assert.match(usage, /打开一个或多个灯。[\s\S]*亮度百分比。范围 0 到 100 %/);
  assert.match(devices, /climate\.study {2}书房空调 {2}off\nlight\.study {2}书房灯 {2}off/);
  assert.doesNotMatch(devices, /温度/);
  assert.match(on, /"service":"light\.turn_on","changed":\[\{"entity_id":"light\.study","name":"书房灯","state":"on"\}\]/);
  assert.match(missing, /status=1[\s\S]*missing required property "temperature"/);
  assert.match(refused, /status=1[\s\S]*HTTP 400）：Provided temperature is out of range。/);
  assert.match(forecast, /"response":\{"weather\.home":\{"forecast":\["晴"\]\}\}/);
  assert.deepEqual(server.serviceCalls.map(call => call.service), ["turn_on", "set_temperature", "get_forecasts"]);
  assert.deepEqual(server.serviceCalls[0].data, { entity_id: "light.study", brightness_pct: 40 });

  // A new domain and a new service in an existing one, with no reload.
  const seen = notices(app.requests.at(-1)).length;
  server.addService("vacuum", "start", { name: "Start", target: {}, fields: {} });
  server.addService("light", "blink", { name: "闪烁", fields: {} });
  assert.ok(await shows("ha", /pa ha vacuum/));
  assert.ok(await shows("ha light", /pa ha light blink {2}闪烁/));
  assert.match((await app.send("扫地", [shell("pa ha vacuum start '{}'; echo status=$?")])).outputs[0], /vacuum\.start[\s\S]*status=0/);
  assert.ok(notices(app.requests.at(-1)).length > seen, "Main was not told about the change");

  // Removed services stop at once. Neighbours keep working.
  server.removeService("vacuum", "start");
  server.removeService("light", "blink");
  assert.ok(await shows("ha", /pa ha vacuum/, false));
  assert.match((await app.send("再试", [shell("pa ha vacuum start '{}'; echo status=$?"), shell("pa ha light blink '{}'; echo status=$?")])).outputs.join(), /status=3[\s\S]*status=3/);

  // A dropped connection keeps the commands and catches up afterwards.
  server.dropConnections();
  server.addService("fan", "toggle", { fields: {} });
  assert.ok(await shows("ha", /pa ha fan/));
  assert.ok(await shows("ha light", /turn-on/));
  assert.equal(new Set(app.requests.map(header)).size, 1, "system prompt or tools changed");

  await fiber.dispose();
  assert.match(await help("ha light"), /status=3/);
  assert.ok(!JSON.stringify(app.results).includes("test-token"));
});

test("dynamic commands stay hidden without the subtree grant, and an unanswered call warns against a blind retry", async t => {
  const server = await startFakeHa({ services: catalog });
  t.after(() => server.close());
  const denied = await fixture(t, { server, grants: ["pa_ext_ha_light", "pa_ext_*", "pa_ext_h*"], control: "all" });
  await denied.loadPlugin();
  assert.ok(await denied.connected());
  await new Promise(resolve => setTimeout(resolve, 200));
  const { outputs } = await denied.send("无授权", [shell("pa --help"), shell("pa ha light turn-on '{}'; echo status=$?")]);
  assert.doesNotMatch(outputs[0], /pa ha\b/);
  assert.match(outputs[1], /status=3/);
  assert.equal(server.serviceCalls.length, 0);

  const app = await fixture(t, { server, grants: ["pa_ext_ha_light_*"], control: "all" });
  await app.loadPlugin();
  assert.ok(await waitFor(async () => /turn-on/.test((await app.send("帮助", [shell("pa ha light --help")])).outputs[0])));
  assert.doesNotMatch((await app.send("帮助", [shell("pa ha --help")])).outputs[0], /climate|devices/);
  server.hangServices();
  const hung = await app.send("没有答复", [shell("pa ha light turn-on '{}'; echo status=$?")]);
  assert.match(hung.outputs[0], /status=1[\s\S]*请求超时。动作可能已经执行/);
});
