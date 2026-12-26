import assert from "node:assert/strict";
import { mkdtempDisposableSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { test, type TestContext } from "node:test";
import { Context } from "@deepseek-ai/cordis";
import { createUserMessage, LlmAdapter, ToolCallId, type StreamChunk } from "@deepseek-ai/dsh-llm";
import { SessionId } from "@deepseek-ai/dsh-session";
import * as persistence from "@deepseek-ai/dsh-session-persistence-jsonl";
import { defineTool } from "@deepseek-ai/dsh-tools";
import * as sense from "@pa-sense/dsh";
import type { ShellNamespace } from "../src/commands.ts";
import { installCli } from "../src/cli.ts";
import { installHost } from "./host.ts";

const root = resolve(import.meta.dirname, "../../..");
const skill = join(root, ".agents/skills/openpa-extend");
const sample = () => import(pathToFileURL(join(skill, "assets/ha/plugin.mjs")).href);
const lamp = "pa_ext_ha_light";
type Request = Parameters<LlmAdapter["stream"]>[0];
type Step = { name: string; args: object };
const shell = (command: string): Step => ({ name: "shell", args: { description: "offline check", command } });
const text = (r: Request) => JSON.stringify(r.messages.map(m => m.content));
const notices = (r: Request) => r.messages.flatMap(m =>
  m.content.flatMap(b => b.type === "text" && b.text.startsWith("【扩展命令】") ? [b.text] : []));
const header = (r: Request) => JSON.stringify({ tools: r.tools, system: r.messages.filter(m => m.role === "system") });

async function fixture(t: TestContext, grants: string[] = [], early = false,
  saved?: { path: string; resume?: boolean }) {
  const home = mkdtempDisposableSync(join(tmpdir(), "pa-extensions-"));
  const dir = saved?.path ?? home.path;
  const ctx = new Context();
  t.after(async () => { await ctx.fiber.dispose(); home.remove(); });
  t.mock.method(globalThis, "fetch", async () => { throw Error("offline"); });
  if (saved) await ctx.plugin(persistence, { root: join(dir, "sessions") }).await();
  const first = early ? ctx.plugin(await sample()) : undefined;
  await installHost(ctx);
  for (const name of ["fs-local", "subprocess-local", "bash-local", "shell-env", "working-directory", "tool-bash", "skill", "tool-skill"]) {
    const plugin = await import("@deepseek-ai/dsh-" + name);
    await ctx.plugin(plugin.default ?? plugin).await();
  }
  await ctx.plugin(sense, { dataDir: home.path }).await();
  const events: Array<{ kind: string; refs: string[]; data: { on: boolean }; observation: boolean }> = [];
  ctx.provide("paAgentmsg", {
    async publish(e: typeof events[number]) { events.push(e); return { accepted: true, duplicate: false }; },
  } as never);
  await ctx.plugin({ inject: ["tools", "agents", "llm"], apply(scope: Context) {
    installCli(scope, { extensionTools: grants, shellPath: "/bin/bash" });
  } }).await();
  if (first) await first.await();
  let cycle = "one";
  ctx.provide("paCognition" as never, { prepare: () => ({ batch: cycle }), inherit: () => () => {} } as never);
  const requests: Request[] = [], plan: Step[] = [], results: string[] = [];
  ctx.on("session/event", (_, e) => {
    if (e.type === "tool/result") results.push(e.data.message.content.map(b => b.type === "text" ? b.text : "").join("\n"));
  });
  class Recorder extends LlmAdapter {
    async *stream(req: Request): AsyncIterable<StreamChunk> {
      requests.push(req);
      const next = plan.shift();
      if (next) {
        yield { type: "block-start", index: 0, blockType: "tool-call" };
        yield { type: "block-end", index: 0, block: {
          type: "tool-call", id: ToolCallId("s" + requests.length), name: next.name, arguments: JSON.stringify(next.args),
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
  async function open() {
    const sessionId = SessionId("pa-main");
    const setup = (scope: Context) => { scope.tools.restrict({ allow: ["source_list", "source_read", "source_search", "bash"] }); };
    const original = process.env.PA_DATA_DIR;
    process.env.PA_DATA_DIR = dir;
    try {
      return saved?.resume
        ? await ctx.agents.resume({ resumeSessionId: sessionId, agentOptions, setup })
        : await ctx.agents.create({ sessionId, agentOptions, meta: { cwd: dir }, setup });
    } finally {
      if (original === undefined) delete process.env.PA_DATA_DIR;
      else process.env.PA_DATA_DIR = original;
    }
  }
  const { agent } = await open();
  async function send(line: string, steps: Step[] = [], target = agent) {
    const start = requests.length, offset = results.length;
    plan.push(...steps);
    target.steer(createUserMessage({ source: { kind: "user" }, content: [{ type: "text", text: line }] }));
    await target.whenIdle();
    assert.equal(plan.length, 0);
    assert.ok(requests.length > start, "no dispatch");
    return { request: requests[start], outputs: results.slice(offset), steps: requests.slice(start) };
  }
  return { ctx, agent, agentOptions, send, requests, events, results, plan, first,
    nextDay() { cycle = "two"; }, dir };
}

test("CLI Main and a separate execution agent discover the same bundled extension skill outside the repo", async t => {
  const { ctx, agent, agentOptions, send, dir } = await fixture(t);
  assert.equal(ctx.tools.get("skill", agent), undefined);
  const entry = await send("增加功能", [shell("pa --help"), shell("pa extend --help"), shell("pa extend")]);
  assert.match(notices(entry.request).join(""), /openpa-extend/);
  assert.doesNotMatch(text(entry.request), /给 OpenPA 增加能力|references\/commands|assets\/ha|pa ha /);
  assert.match(entry.outputs[0], /pa extend/);
  assert.match(entry.outputs[1], /references\/commands.md/);
  assert.match(entry.outputs[2], /给 OpenPA 增加能力/);
  const resources = ["references/commands.md", "references/sense.md", "references/install.md", "references/management.md",
    "assets/ha/package.json", "assets/ha/cordis.patch.yml"];
  const read = await send("参考", resources.map(file => shell("pa extend '" + JSON.stringify({ file }) + "'")));
  for (const [i, file] of resources.entries()) {
    assert.ok(entry.outputs[1].includes(file));
    assert.ok(read.outputs[i].includes(readFileSync(join(skill, file), "utf8").trim()));
  }
  const { outputs } = await send("读资源", [
    shell("pa extend '{\"file\":\"assets/ha/plugin.mjs\"}'"),
    shell("pa extend '{\"file\":\"../../package.json\"}'; echo exit=$?"),
  ]);
  assert.match(outputs[0], /ctx.paCli.namespace\("ha"/);
  assert.doesNotMatch(outputs[1], /workspaces/);
  assert.match(outputs[1], /exit=[123]/);
  const { agent: worker } = await ctx.agents.create({ sessionId: SessionId("worker"), agentOptions, meta: { cwd: dir } });
  const coding = await send("开发演示", [{ name: "skill", args: { name: "openpa-extend" } }], worker);
  assert.match(text(coding.request), /openpa-extend/);
  assert.match(coding.outputs[0], /给 OpenPA 增加能力/);
  const definition = await ctx.skills.get("openpa-extend", { scope: worker, cwd: dir });
  assert.equal(definition?.provider, "pa-shell");
  assert.deepEqual(definition.resourceBase, { kind: "directory", path: skill });
  const source = readFileSync(join(skill, "SKILL.md"), "utf8").replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, "").trim();
  assert.equal(definition.content.trim(), source);
  assert.ok(entry.outputs[2].includes(source));
});

test("Main reads the skills that installed plugins ship and nothing else", async t => {
  const { ctx, send } = await fixture(t);
  const add = (name: string, source: string) => ctx.plugin({ inject: ["skills"], apply(scope: Context) {
    scope.skills.register({ name, description: name + " 简介", source, provider: "sample", content: name + " 正文" });
  } });
  const plugin = add("demo-rules", "bundled");
  await plugin.await();
  await add("private-notes", "user-dsh").await();
  const read = (name: string) => shell("pa guide '" + JSON.stringify({ name }) + "'; echo exit=$?");
  const { outputs } = await send("看技能", [shell("pa --help"), shell("pa guide"), read("demo-rules"), read("private-notes"), read("../demo-rules")]);
  assert.match(outputs[0], /pa guide/);
  assert.match(outputs[1], /demo-rules：demo-rules 简介/);
  assert.match(outputs[1], /openpa-extend：/);
  assert.doesNotMatch(outputs[1], /private-notes/);
  assert.match(outputs[2], /demo-rules 正文[\s\S]*exit=0/);
  for (const refused of outputs.slice(3)) {
    assert.match(refused, /exit=[123]/);
    assert.doesNotMatch(refused, /正文/);
  }
  await plugin.dispose();
  assert.doesNotMatch((await send("再看", [shell("pa guide")])).outputs[0], /demo-rules/);
});

test("a late HA plugin exposes its own subtree, executes, reads back and unloads with a stable Main header", async t => {
  const { ctx, requests, events, agent, send, nextDay } = await fixture(t, [lamp]);
  const before = await send("先聊天");
  const plugin = ctx.plugin(await sample());
  await plugin.await();
  assert.equal(requests.length, 1);
  assert.equal(ctx.tools.get(lamp), undefined);
  assert.equal(ctx.tools.get(lamp, agent), undefined);
  const on = shell("pa ha light '{\"on\":true}'");
  const after = await send("现在呢", [
    shell("pa --help"), shell("pa ha --help"), shell("pa ha light --help"),
    shell("pa sense list"), shell("pa sense read '{\"ref\":\"ha:light\"}'"), on, on,
    shell("pa sense read '{\"ref\":\"ha:light\"}'"),
  ]);
  const [list,group,help,sources,off,first,second,read] = after.outputs;
  assert.match(list, /pa ha\b/);
  assert.doesNotMatch(list, /pa ha light/);
  assert.match(group, /pa ha light/);
  assert.doesNotMatch(list + group, /on 为布尔值|pa_ext_ha_light/);
  assert.match(help, /boolean/);
  assert.match(sources, /Home Assistant 模拟灯/);
  assert.match(off, /模拟灯已关/);
  assert.match(first, /"changed":true/);
  assert.match(first, /"entity_id":"light.study"/);
  assert.match(second, /"changed":false/);
  assert.match(read, /模拟灯已开/);
  assert.equal(events.length, 1);
  assert.equal(events[0].kind, "sense.ha.changed");
  assert.equal(events[0].data.on, true);
  assert.equal(events[0].observation, true);
  assert.match(read, /external-content/);
  const ref = events[0].refs[0];
  assert.match((await send("回查", [shell("pa sense read '" + JSON.stringify({ref}) + "'")])).outputs[0], /模拟灯已开/);
  for (const r of after.steps) {
    assert.equal(header(r), header(before.request));
    assert.equal(notices(r).filter(s => s.includes("新增 pa ha --help")).length, 1);
  }
  assert.doesNotMatch(text(after.request), /pa_ext_ha_light|pa ha light|on 为布尔值|properties|模拟灯已开/);
  assert.ok(text(after.request).indexOf("新增 pa ha --help") > text(after.request).indexOf("现在呢"));
  assert.deepEqual(after.request.messages.slice(0, before.request.messages.length), before.request.messages);
  const later = await send("再聊");
  assert.equal(notices(later.request).filter(s => s.includes("新增 pa ha --help")).length, 1);
  await plugin.dispose();
  const count = requests.length;
  const reloaded = ctx.plugin(await sample());
  await reloaded.await();
  assert.equal(requests.length, count);
  assert.deepEqual(notices((await send("重载")).request), notices(later.request));
  nextDay();
  const day = await send("换日");
  assert.equal(notices(day.request).filter(s => s.includes("可用 pa ha --help")).length, 1);
  assert.doesNotMatch(text(day.request), /新增 pa ha --help/);
  await reloaded.dispose();
  const gone = await send("卸载", [shell("pa ha light --help; echo denied=$?; pa sense list")]);
  assert.match(notices(gone.request).join(""), /移除 pa ha/);
  assert.match(gone.outputs[0], /denied=3/);
  assert.doesNotMatch(gone.outputs[0], /Home Assistant 模拟灯/);
  assert.ok(requests.every(r => header(r) === header(before.request)));
});

const switchOn = "pa ha light '{\"on\":true}'";
const invoke = (command = switchOn) => shell(command + "; echo status=$?");
const direct = { name: lamp, args: { on: true } };

test("a bundle installed before Shell and Sense stays read-only without an exact host grant", async t => {
  const { ctx, first, events, send } = await fixture(t, ["pa_ext_ha", "*"], true);
  assert.ok(first);
  const { request, outputs } = await send("看看有什么", [
    shell("pa --help"), invoke("pa ha --help"), invoke("pa ha light --help"), invoke(), direct,
    { name: "pa_branch", args: { tool: lamp, json: '{"on":true}' } },
    shell("pa sense read '{\"ref\":\"ha:light\"}'"),
  ]);
  assert.doesNotMatch(text(request), /pa ha\b|pa_ext_ha_light/);
  assert.doesNotMatch(outputs[0], /pa ha/);
  assert.match(outputs[1], /status=3/);
  assert.match(outputs[2], /status=3/);
  assert.match(outputs[3], /status=3/);
  assert.match(outputs.at(-1) ?? assert.fail("missing Sense result"), /模拟灯已关/);
  assert.equal(events.length, 0);
  await first.dispose();
  await assert.rejects(ctx.paSense.read("ha:light", 0));
});

test("grants do not install an Agent tool or grant a command to an inherited or restricted Fork", async t => {
  const { ctx, agent, events, send, requests, plan, results } = await fixture(t, [lamp], true);
  const initial = await send("first", [direct, invoke("pa ha light '{\"on\":\"yes\"}'"),
    invoke("pa ha light '{\"on\":true,\"entity_id\":\"light.other\"}'")]);
  assert.match(notices(initial.request).join(""), /可用 pa ha --help/);
  assert.doesNotMatch(header(initial.request), /pa ha\b|pa_ext_|设置模拟灯/);
  assert.doesNotMatch(initial.outputs[1], /status=0/);
  assert.doesNotMatch(initial.outputs[2], /status=0/);
  const childSteps = [shell("pa --help"), invoke(), direct, { name: "pa_branch", args: { tool: lamp, json: '{"on":true}' } }];
  for (const role of ["fork", "voice", "heartbeat", "recall", "watch", "dream"] as const) {
    const offset = results.length, start = requests.length;
    const passive = role === "recall" || role === "dream";
    const execution = role === "watch" ? "restricted" : passive
      ? ctx.paCli.restricted ? "sandbox" : "restricted" : "inherit";
    // Match the shipping Recall grant. Additional native reads intentionally
    // extend the common prefix when sandbox execution is unavailable.
    const readTool = role === "recall" ? "memory_deep_search" : "source_read";
    plan.push(...childSteps);
    const answer = await ctx.paFork.run({
      parent: agent, role, task: "inspect", execution,
      allowTools: execution === "inherit" ? undefined : [lamp, readTool, "shell"],
    });
    assert.equal(answer.reason?.kind, "completed");
    assert.equal(plan.length, 0);
    assert.equal(results.length - offset, childSteps.length);
    assert.doesNotMatch(results[offset], /pa ha\b|pa extend/);
    if (execution !== "restricted") assert.match(results[offset + 1], /status=3/);
    for (const r of requests.slice(start)) {
      assert.deepEqual(r.tools, initial.request.tools);
      assert.doesNotMatch(text(r), /移除 pa ha|移除 pa extend|工具更新/);
    }
  }
  assert.equal(events.length, 0);
  const [reading] = (await ctx.paSense.read("ha:light", 0)).items;
  assert.equal(reading.meta?.on, false);
  const { outputs } = await send("允许的主会话操作", [invoke("echo '{\"on\":true,\"entity_id\":\"light.study\"}' | pa ha light --json")]);
  assert.match(outputs[0], /resultRef/);
  assert.match(outputs[0], /status=0/);
  assert.equal(events.length, 1);
});

test("an extra native Recall read extends only the suffix and grants no private command", async t => {
  const { ctx, agent, events, send, requests, plan, results } = await fixture(t, [lamp], true);
  const { request } = await send("first");
  const start = requests.length;
  plan.push({ name: "source_read", args: { ref: "ha:light" } }, direct,
    { name: "pa_branch", args: { tool: lamp, json: '{"on":true}' } });
  const answer = await ctx.paFork.run({
    parent: agent, role: "recall", execution: "restricted", task: "extra read",
    allowTools: [lamp, "source_read", "shell"],
  });
  assert.equal(answer.reason?.kind, "completed");
  assert.equal(plan.length, 0);
  assert.match(results[0], /模拟灯已关/);
  for (const r of requests.slice(start)) {
    assert.deepEqual(r.tools?.slice(0, -1), request.tools);
    assert.equal(r.tools?.at(-1)?.name, "source_read");
  }
  assert.equal(events.length, 0);
});

test("Shell private commands obey live guards and DSH approval decisions", async t => {
  const { ctx, events, send } = await fixture(t, [lamp], true);
  let attempts = 0;
  const stop = ctx.on("tools/pre-execute", async (e, next) => {
    if (e.name !== lamp) return next();
    attempts++;
    return { kind: "deny", reason: "需要本人确认", info: { name: "Denied", code: "DENIED" } };
  });
  const blocked = await send("审批", [shell("pa ha light --help"), invoke()]);
  assert.equal(attempts, 1);
  assert.match(blocked.outputs[1], /需要本人确认/);
  assert.match(blocked.outputs[1], /status=3/);
  stop();
  const release = ctx.tools.guard(e => e.name === lamp ? { reason: "当前目录禁止开灯", info: { name: "Denied", code: "DENIED" } } : undefined);
  assert.match((await send("目录", [invoke()])).outputs[0], /当前目录禁止开灯/);
  assert.equal(events.length, 0);
  release();
  assert.match((await send("允许", [invoke()])).outputs[0], /status=0/);
  assert.equal(events.length, 1);
});

function sensor(group: ShellNamespace, command: string, run: () => void = () => {},
  summary = "核对虚拟开关", when?: () => boolean) {
  return { command, summary, when, tool: defineTool({
    name: "pa_ext_" + group.path.replaceAll(" ", "_") + "_" + command, description: "private-help-only",
    parameters: {}, output: { schema: { type: "string" }, render: (_, text) => [{ type: "text", text }] },
    async execute() { run(); return "executed"; },
  }) };
}

// Separate instances deliberately share a display name. Cordis ownership,
// including disposal, comes from the actual context tree.
async function consumer(parent: Context) {
  const fiber = parent.plugin({ name: "example", inject: ["paCli"], apply() {} });
  await fiber.await();
  return fiber;
}

test("Cordis ancestry owns the command tree and help reveals only the next authorized layer", async t => {
  const { ctx, requests, send } = await fixture(t, [lamp, "pa_ext_ha_fan", "pa_ext_ha_scene_apply", "pa_ext_ha_scene_sync_run"]);
  const before = await send("before");
  const main = await consumer(ctx);
  const other = await consumer(ctx);
  const ha = main.ctx.paCli.namespace("ha", "Home Assistant");
  const actions: string[] = [];
  const add = (group: ShellNamespace, name: string) => group.register(sensor(group, name, () => actions.push(name)));
  add(ha, "light");
  add(ha, "fan");
  add(ha, "hidden");
  const wrapper = await consumer(main.ctx);
  const child = await consumer(wrapper.ctx);
  const scene = child.ctx.paCli.namespace("ha scene", "场景");
  assert.throws(() => wrapper.ctx.paCli.namespace("ha late", "插入中间层"), /子插件注册前/);
  add(scene, "apply");
  const nested = await consumer(child.ctx);
  const sync = nested.ctx.paCli.namespace("ha scene sync", "同步");
  add(sync, "run");
  assert.equal(requests.length, 1);
  assert.throws(() => main.ctx.paCli.namespace("other", "重复"), /已经绑定/);
  assert.throws(() => other.ctx.paCli.namespace("ha", "同名"), /已占用/);
  assert.throws(() => other.ctx.paCli.namespace("ha door", "越界"), /父插件/);
  assert.throws(() => other.ctx.paCli.namespace("ha scene", "冒充"), /父插件/);
  const invalid = await consumer(main.ctx);
  assert.throws(() => invalid.ctx.paCli.namespace("other", "脱离父级"), /父插件/);
  assert.throws(() => invalid.ctx.paCli.namespace("ha scene other", "跳层"), /父插件/);
  assert.throws(() => invalid.ctx.paCli.namespace("ha light", "占用叶子"), /冲突/);
  assert.throws(() => add(ha, "scene"), /子树冲突/);
  assert.throws(() => add(ha, "light"), /重复/);
  assert.throws(() => ha.register({ ...sensor(ha, "lamp"), command: "scene apply" }), /相对名称/);

  const { request, outputs, steps } = await send("help", [
    shell("pa --help"), shell("pa ha --help"), shell("pa ha scene --help"), shell("pa ha scene sync --help"),
    shell("pa ha scene sync run --help"), invoke("pa ha fan"), invoke("pa ha light"),
    invoke("pa ha scene apply"), invoke("pa ha scene sync run"), invoke("pa ha hidden"),
    invoke("pa ha scene"), invoke("pa 'ha scene' apply"), invoke("pa ha light extra --help"),
  ]);
  assert.equal(header(request), header(before.request));
  assert.deepEqual(request.messages.slice(0, before.request.messages.length), before.request.messages);
  for (const r of steps) assert.equal(notices(r).filter(s => s.includes("新增 pa ha --help")).length, 1);
  assert.doesNotMatch(text(request), /pa ha (?:light|fan|scene|hidden)|pa_ext_ha|private-help-only/);
  assert.match(outputs[0], /pa ha\b/);
  assert.doesNotMatch(outputs[0], /pa ha (light|scene|fan)/);
  for (const key of ["light", "fan", "scene"]) assert.ok(outputs[1].includes("pa ha " + key));
  assert.doesNotMatch(outputs[1], /scene (?:apply|sync)|hidden/);
  assert.match(outputs[2], /pa ha scene apply/);
  assert.match(outputs[2], /pa ha scene sync/);
  assert.doesNotMatch(outputs[2], /sync run|pa ha (light|fan)|pa sense/);
  assert.match(outputs[3], /pa ha scene sync run/);
  assert.doesNotMatch(outputs.slice(0, 4).join(""), /private-help-only/);
  assert.match(outputs[4], /private-help-only/);
  for (const result of outputs.slice(5, 9)) assert.match(result, /status=0/);
  for (const result of outputs.slice(9)) assert.match(result, /status=3/);
  assert.deepEqual(actions, ["fan", "light", "apply", "run"]);

  const unavailable = invalid.ctx.paCli.namespace("ha offline", "不应展示");
  add(unavailable, "off");
  const hidden = await send("hidden", [shell("pa ha --help"), invoke("pa ha offline --help")]);
  assert.doesNotMatch(hidden.outputs[0], /offline|不应展示/);
  assert.match(hidden.outputs[1], /status=3/);
  assert.deepEqual(notices(hidden.request), notices(request));
  await child.dispose();
  const reduced = await send("child gone", [shell("pa ha --help"), invoke("pa ha scene sync run")]);
  assert.match(reduced.outputs[0], /pa ha light/);
  assert.doesNotMatch(reduced.outputs[0], /scene/);
  assert.match(reduced.outputs[1], /status=3/);
  assert.match(notices(reduced.request).at(-1) ?? "", /更新 pa ha --help/);
  assert.throws(() => add(sync, "late"), /已释放/);
  const fresh = await consumer(main.ctx);
  const reloaded = fresh.ctx.paCli.namespace("ha scene", "场景");
  add(reloaded, "apply");
  assert.match((await send("child back", [invoke("pa ha scene apply")])).outputs[0], /status=0/);
  await main.dispose();
  assert.throws(() => add(ha, "late"), /已释放/);
  const gone = await send("parent gone", [invoke("pa ha --help"), invoke("pa ha scene apply")]);
  assert.match(notices(gone.request).at(-1) ?? "", /移除 pa ha/);
  for (const result of gone.outputs) assert.match(result, /status=3/);
  const next = other.ctx.paCli.namespace("ha", "新实例");
  add(next, "light");
  ha.dispose();
  assert.match((await send("reclaim", [invoke("pa ha light")])).outputs[0], /status=0/);
});

test("releasing a plugin tree during approval revokes old handles and preserves a replacement", async t => {
  const { ctx, send } = await fixture(t, ["pa_ext_ha_scene_apply"]);
  const parent = await consumer(ctx);
  const child = await consumer(parent.ctx);
  const ha = parent.ctx.paCli.namespace("ha", "模拟控制");
  const scene = child.ctx.paCli.namespace("ha scene", "场景");
  const called: string[] = [];
  const off = scene.register(sensor(scene, "apply", () => called.push("old")));
  const other = await consumer(ctx);
  const next = await consumer(other.ctx);
  const release = ctx.on("tools/pre-execute", async (e, proceed) => {
    if (e.name === "pa_ext_ha_scene_apply") {
      ha.dispose();
      other.ctx.paCli.namespace("ha", "模拟控制");
      const fresh = next.ctx.paCli.namespace("ha scene", "场景");
      fresh.register(sensor(fresh, "apply", () => called.push("new")));
    }
    return proceed();
  });
  const attempt = invoke("pa ha scene apply");
  const stale = await send("swap", [attempt]);
  assert.doesNotMatch(stale.outputs[0], /status=0/);
  assert.deepEqual(called, []);
  assert.throws(() => scene.register(sensor(scene, "other")), /已释放/);
  release();
  off();
  scene.dispose();
  await parent.dispose();
  const current = await send("next", [attempt]);
  assert.match(current.outputs[0], /status=0/);
  assert.deepEqual(called, ["new"]);
  assert.deepEqual(notices(current.request), notices(stale.request));
});

test("multiple plugin roots get a short notice and keep their original anchors across a persisted restart", async t => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), "pa-resume-"));
  const roots = ["updates", "desk", "study", "office", "garden"];
  const grants = [...roots.map(name => "pa_ext_" + name + "_check"), "pa_ext_desk_fan"];
  async function start(resume = false) {
    const host = await fixture(t, grants, false,
      { path: tmp.path, resume });
    for (const root of roots) {
      const plugin = await consumer(host.ctx);
      const group = plugin.ctx.paCli.namespace(root, "查看状态");
      const names = root === "desk" ? ["check", "fan"] : ["check"];
      for (const name of resume ? names.reverse() : names) group.register(sensor(group, name));
    }
    return host;
  }
  const first = await start();
  const original = await first.send("first");
  const hints = notices(original.request);
  assert.equal(hints.length, 1);
  assert.match(hints[0], /另有 4 项，见 pa --help/);
  assert.doesNotMatch(text(original.request), /desk fan|private-help-only/);
  const summary = readFileSync(join(tmp.path, "pa-main.notices.json"), "utf8");
  assert.doesNotMatch(summary, /private-help-only/);
  await first.ctx.fiber.dispose();
  const second = await start(true);
  try {
    const resumed = await second.send("second", [shell("pa --help"), invoke("pa desk fan"), invoke("pa 'desk fan'")]);
    assert.deepEqual(notices(resumed.request), hints);
    assert.equal(header(resumed.request), header(original.request));
    assert.deepEqual(resumed.request.messages.slice(0, original.request.messages.length), original.request.messages);
    assert.match(resumed.outputs[0], /pa desk\b/);
    assert.doesNotMatch(resumed.outputs[0], /pa desk fan/);
    assert.match(resumed.outputs[1], /status=0/);
    assert.match(resumed.outputs[2], /status=3/);
  } finally { await second.ctx.fiber.dispose(); }
});

test("revoke and replace during approval never executes a stale call, and changes append once", async t => {
  const { ctx, send } = await fixture(t, ["pa_ext_desk_check"]);
  const executed: string[] = [];
  let visible = true;
  const desk = ctx.paCli.namespace("desk", "桌面控制");
  const make = (label: string) => sensor(desk, "check", () => executed.push(label), label, () => visible);
  const off = desk.register(make("第一版"));
  const start = await send("first");
  let release: (() => void) | undefined;
  const swap = ctx.on("tools/pre-execute", async (e, next) => {
    if (e.name === "pa_ext_desk_check") {
      off();
      release = desk.register(make("第二版"));
    }
    return next();
  });
  const denied = await send("swap", [invoke("pa desk check")]);
  assert.deepEqual(executed, []);
  assert.doesNotMatch(denied.outputs[0], /status=0/);
  swap();
  off();
  const second = await send("only once", [invoke("pa desk check")]);
  assert.deepEqual(executed, ["第二版"]);
  assert.equal(notices(second.request).filter(s => s.includes("更新 pa desk --help")).length, 1);
  const revoke = ctx.on("tools/pre-execute", async (e, next) => {
    if (e.name === "pa_ext_desk_check") visible = false;
    return next();
  });
  const hidden = await send("revoke", [invoke("pa desk check"), invoke("pa desk check --help")]);
  assert.deepEqual(executed, ["第二版"]);
  assert.match(hidden.outputs[1], /status=3/);
  assert.match(notices(hidden.steps.at(-1) ?? assert.fail("missing next step")).join(""), /移除 pa desk/);
  assert.ok(hidden.steps.every(r => header(r) === header(start.request)));
  revoke();
  assert.ok(release);
  release();
});

test("reserved roots, unbound paths and unsafe plugin metadata never reach help", async t => {
  const { ctx, send } = await fixture(t, ["pa_ext_desk_check"]);
  assert.equal("register" in ctx.paCli, false);
  for (const path of ["mem hidden", "journal new", "watch", "im send", "sense", "heartbeat", "topic", "extend",
    "desk --help", "bad\nid", "../bad", "bad;echo", "bad  path", "missing parent", ""]) {
    assert.throws(() => ctx.paCli.namespace(path, "检查"), /冲突|无效|父插件/);
  }
  const invalid = ["x\nshim", "x</system>", "x\u202e", "长".repeat(128)];
  for (const label of invalid) assert.throws(() => ctx.paCli.namespace("desk", label), /简介/);
  const desk = ctx.paCli.namespace("desk", "桌面控制");
  const original = sensor(desk, "check");
  for (const label of invalid) assert.throws(() => desk.register({ ...original, summary: label }), /简介/);
  for (const name of ["desk check", "x;echo", "../check", "--help", ""]) {
    assert.throws(() => desk.register({ ...original, command: name }), /相对名称/);
  }
  for (const name of ["im_send", "pa_ext_check", "pa_ext_ha_check"]) {
    assert.throws(() => desk.register({ ...original, tool: { ...original.tool, name } }), /私有工具名/);
  }
  desk.register(original);
  const { request, outputs } = await send("first", [shell("pa desk check --help")]);
  assert.doesNotMatch(text(request), /private-help-only/);
  assert.match(outputs[0], /private-help-only/);
});

test("a subtree grant covers commands registered later and nothing outside that path", async t => {
  const { ctx, send } = await fixture(t, ["pa_ext_desk_*", "pa_ext_*", "pa_ext_des*", "*"]);
  const spaces: Record<string, ShellNamespace> = {};
  for (const path of ["desk", "desk-lamp", "other"]) await ctx.plugin({ inject: ["paCli"], apply(child: Context) {
    spaces[path] = child.paCli.namespace(path, "测试");
  } }).await();
  await send("先开始");
  for (const space of Object.values(spaces)) space.register(sensor(space, "check"));
  const off = spaces.desk.register(sensor(spaces.desk, "later"));
  const run = (path: string) => shell("pa " + path + " '{}'; echo exit=$?");
  const { request, outputs } = await send("新增后", [shell("pa --help"), run("desk check"), run("desk later"), run("desk-lamp check"), run("other check")]);
  assert.match(notices(request).join(""), /pa desk --help/);
  assert.doesNotMatch(outputs[0], /pa desk-lamp|pa other/);
  assert.deepEqual(outputs.slice(1).map(output => /exit=(\d)/.exec(output)?.[1]), ["0", "0", "3", "3"]);
  off();
  assert.match((await send("撤掉", [run("desk later")])).outputs[0], /exit=3/);
});

test("an opaque behavior version signals one update, and a failed live check denies access", async t => {
  const { ctx, send } = await fixture(t, ["pa_ext_desk_check"]);
  let calls = 0, online = true;
  const desk = ctx.paCli.namespace("desk", "桌面控制");
  const register = (version: string) => desk.register({
    ...sensor(desk, "check", () => { calls++; }, "检查开关", () => {
      if (!online) throw Error("private connection error");
      return true;
    }),
    version,
  });
  const off = register("v1");
  await send("开始");
  off();
  register("v2");
  const next = await send("新版本", [invoke("pa desk check")]);
  assert.equal(calls, 1);
  for (const r of next.steps) {
    assert.equal(notices(r).filter(s => s.includes("更新 pa desk --help")).length, 1);
    assert.doesNotMatch(text(r), /private-help-only|\bv2\b/);
  }
  online = false;
  const gone = await send("离线", [invoke("pa desk check --help"), invoke("pa desk check")]);
  assert.equal(calls, 1);
  assert.match(notices(gone.request).at(-1) ?? "", /移除 pa desk/);
  for (const result of gone.outputs) {
    assert.match(result, /status=3/);
    assert.doesNotMatch(result, /private connection error/);
  }
});
