import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempDisposableSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { test, type TestContext } from "node:test";
import { Context } from "@deepseek-ai/cordis";
import { createUserMessage, LlmAdapter, ToolCallId, type StreamChunk } from "@deepseek-ai/dsh-llm";
import { SessionId } from "@deepseek-ai/dsh-session";
import { installCli } from "../src/cli.ts";
import { installHost } from "./host.ts";
import { type Rule, ManagementStore, verbs } from "../src/managed-store.ts";

const project = resolve(import.meta.dirname, "../../..");
const server = [
  'import { createInterface } from "node:readline";',
  'import { appendFileSync } from "node:fs";',
  'const rpc = createInterface({input:process.stdin});',
  'for await(const line of rpc) {',
  ' const {id,method,params}=JSON.parse(line); if(id===undefined)continue;',
  ' let result;',
  ' if(method==="initialize")result={protocolVersion:params.protocolVersion,capabilities:{tools:{}},serverInfo:{name:"local-fixture",version:"1"},instructions:"SCOPE_ONLY_INSTRUCTION"};',
  ' else if(method==="tools/list") result={tools:[{name:"echo",description:"SCOPED_TOOL_DETAIL",inputSchema:{type:"object",properties:{text:{type:"string"}},required:["text"]}}]};',
  ' else if(method==="tools/call"){appendFileSync("calls.log",params.arguments.text+"\\n");result={content:[{type:"text",text:"receipt/"+params.arguments.text}]};}',
  ' else result={};',
  ' console.log(JSON.stringify({jsonrpc:"2.0",id,result}));',
  '}',
].join("\n");

function files(t: TestContext) {
  const home = mkdtempDisposableSync(join(tmpdir(), "pa-admin-"));
  const root = home.path, data = join(root, "data"), policy = join(root, "catalog.json");
  mkdirSync(data);
  mkdirSync(join(root, "recipe"));
  function skill(content: string) {
    writeFileSync(join(root, "recipe", "SKILL.md"), "---\nname: recipe\ndescription: A local workflow\n---\n" + content);
  }
  skill("RECIPE_ONE");
  writeFileSync(join(root, "fixture.mjs"), server);
  writeFileSync(join(root, "service.json"), JSON.stringify({ transport: "stdio", command: "node", args: ["./fixture.mjs"] }));
  const bundle = join(root, "reporter");
  mkdirSync(bundle);
  writeFileSync(join(bundle, "package.json"), JSON.stringify({
    name: "reporter", version: "0.0.1", type: "module", engines: { dsh: "0.2.2-rc.5" },
    exports: { ".": "./index.mjs", "./package.json": "./package.json" }, dsh: { bundle: { patch: "./cordis.patch.yml" } },
  }));
  writeFileSync(join(bundle, "cordis.patch.yml"), "- insert:\n    - id: reporter-test\n      name: './index.mjs'\n");
  writeFileSync(join(bundle, "index.mjs"), "export function apply() {}");
  const entries: Rule[] = [
    { kind: "skill", name: "recipe", source: "./recipe", target: "coding", actions: verbs.skill },
    { kind: "mcp", name: "station", source: "./service.json", target: "coding", actions: verbs.mcp },
    { kind: "skill", name: "recipe", source: "./recipe", target: "main", actions: verbs.skill },
    { kind: "mcp", name: "desk", source: "./service.json", target: "main", actions: verbs.mcp },
    { kind: "plugin", name: "reporter", source: "./reporter", target: "host", actions: verbs.plugin },
  ];
  const save = () => writeFileSync(policy, JSON.stringify({ entries }));
  save();
  t.after(() => home.remove());
  return { root, policy, data, entries, skill, save };
}

type Req = Parameters<LlmAdapter["stream"]>[0];
type Step = { name: string; args: object };
const bash = (command: string): Step => ({ name: "shell", args: { description: "fixture", command: command + "; echo status=$?" } });
const ok = (v: string) => assert.match(v, /status=0/);
const denied = (v: string) => assert.match(v, /status=[123]/);
const header = (r: Req) => JSON.stringify([r.tools, r.messages.filter(m => m.role === "system").map(m => m.content)]);

async function host(t: TestContext, f: ReturnType<typeof files>, enabled = true) {
  const ctx = new Context();
  t.after(async () => { await ctx.fiber.dispose(); });
  await installHost(ctx);
  for (const kind of ["fs-local", "subprocess-local", "bash-local", "shell-env", "working-directory", "tool-bash", "skill", "tool-skill"]) {
    const mod = await import("@deepseek-ai/dsh-" + kind);
    await ctx.plugin(mod.default ?? mod).await();
  }
  // Simulate only the preset lookup in unit tests. End-to-end tests use real DSH spawn.
  const scopes = new WeakSet<Context>();
  ctx.provide("agentPresets", { composedPreset: (scope: Context) => scopes.has(scope) ? "coding" : undefined } as never);
  await ctx.plugin({ inject: ["tools", "agents", "llm"], apply(scope: Context) {
    installCli(scope, { toolMode: "cli", managementPolicy: enabled ? f.policy : undefined, dataDir: f.data });
  } }).await();
  const reqs: Req[] = [], plan: Step[] = [], receipts: string[] = [];
  ctx.on("session/event", (_, e) => {
    if (e.type === "tool/result") receipts.push(e.data.message.content.map(b => b.type === "text" ? b.text : "").join("\n"));
  });
  class Driver extends LlmAdapter {
    async *stream(req: Req): AsyncIterable<StreamChunk> {
      reqs.push(req);
      const s = plan.shift();
      if (s) {
        yield { type: "block-start", index: 0, blockType: "tool-call" };
        yield { type: "block-end", index: 0, block: { type: "tool-call", name: s.name,
          id: ToolCallId("a" + reqs.length), arguments: JSON.stringify(s.args) } };
        yield { type: "finish", reason: { kind: "tool-calls" } };
      } else {
        yield { type: "block-start", index: 0, blockType: "text" };
        yield { type: "block-end", index: 0, block: { type: "text", text: "ok" } };
        yield { type: "finish", reason: { kind: "stop" } };
      }
    }
  }
  ctx.llm.registerAdapter(["test"], new Driver());
  const agentOptions = { provider: "test", model: "offline" };
  const { agent } = await ctx.agents.create({ sessionId: SessionId("pa-main"), agentOptions, meta: { cwd: f.root },
    setup(c) { c.tools.restrict({ allow: ["bash"] }); } });
  async function worker(id: string, real = true) {
    return (await ctx.agents.create({ sessionId: SessionId(id), agentOptions, meta: { cwd: f.root, agentPreset: "coding", origin: "subagent" },
      setup(c) { if (real) scopes.add(c); } })).agent;
  }
  async function send(steps: (string | Step)[], actor = agent) {
    const start = reqs.length, offset = receipts.length;
    plan.push(...steps.map(s => typeof s === "string" ? bash(s) : s));
    actor.steer(createUserMessage({ source: { kind: "user" }, content: [{ type: "text", text: "check" }] }));
    await actor.whenIdle();
    assert.equal(plan.length, 0);
    assert(reqs.length > start);
    return { steps: reqs.slice(start), results: receipts.slice(offset) };
  }
  return { ctx, agent, send, worker, reqs, plan, receipts };
}

test("management roots default off, Main cannot invent a source, target or grant", async t => {
  const f = files(t);
  const off = await host(t, f, false);
  const initial = await off.send(["pa --help", "pa skill install ./recipe --target coding", "pa extend"]);
  assert.doesNotMatch(initial.results[0], /pa skill|pa mcp|pa plugin/);
  denied(initial.results[1]);
  ok(initial.results[2]);
  for (const path of ["skill", "mcp", "plugin"]) assert.throws(() => off.ctx.paCli.namespace(path, "抢占"), /冲突/);
  const blocked = await host(t, f);
  const first = await blocked.send(["pa --help", "pa skill --help", "pa skill install --help",
    "pa skill install ../recipe --target coding", "pa mcp add ./service.json --target fork", "pa skill install ./recipe",
    "pa plugin install ./recipe", "pa mcp enable station --target main", "pa mcp add ./unknown.json --target coding",
    "pa skill read recipe --target coding", "pa skill install ./recipe --target coding --target main"]);
  assert.match(first.results[0], /pa skill/);
  assert.match(first.results[1], /pa skill install/);
  assert.match(first.results[2], /--target/);
  first.results.slice(3).forEach(denied);
  assert(!existsSync(join(f.data, "pa-managed/bindings.json")));
  assert.equal(header(first.steps[0]), header(initial.steps[0]));
  const release = blocked.ctx.on("tools/pre-execute", async (e, next) => e.name === "pa_ext_skill_install"
    ? { kind: "deny", reason: "not approved", info: { name: "Denied", code: "DENIED" } } : next());
  denied((await blocked.send(["pa skill install ./recipe --target coding"])).results[0]);
  release();
  assert(!existsSync(join(f.data, "pa-managed/bindings.json")));
});

test("Skill copies are scoped, versioned, durable and removed from active Coding", async t => {
  const f = files(t);
  let h = await host(t, f);
  const original = await h.send([]);
  const before = await h.worker("before");
  assert.equal(await h.ctx.skills.get("recipe", { scope: before }), undefined);
  const setup = await h.send(["pa skill search rec --target coding", "pa skill install ./recipe --target coding",
    "pa skill list --target coding", "pa skill install ./recipe --target main", "pa skill read recipe --target main"]);
  setup.results.forEach(ok);
  assert.match(setup.results[0], /recipe/);
  assert.match(setup.results[4], /RECIPE_ONE/);
  assert.deepEqual(setup.steps[0].messages.slice(0, original.steps[0].messages.length), original.steps[0].messages);
  assert.equal(await h.ctx.skills.get("recipe", { scope: h.agent }), undefined);
  const worker = await h.worker("coding-1");
  const skill = { name: "skill", args: { name: "recipe" } };
  const loaded = await h.send([skill], worker);
  assert.match(JSON.stringify(loaded.steps[0].messages), /recipe/);
  assert.match(loaded.results[0], /RECIPE_ONE/);
  f.skill("RECIPE_TWO");
  assert.match((await h.send(["pa skill read recipe --target main"])).results[0], /RECIPE_ONE/);
  ok((await h.send(["pa skill update recipe --target coding"])).results[0]);
  assert.equal(await h.ctx.skills.get("recipe", { scope: worker }), undefined);
  await h.ctx.fiber.dispose();
  h = await host(t, f);
  const after = await h.worker("coding-2");
  assert.match((await h.send([skill], after)).results[0], /RECIPE_TWO/);
  ok((await h.send(["pa skill remove recipe --target coding"])).results[0]);
  assert.equal(await h.ctx.skills.get("recipe", { scope: after }), undefined);
  assert.equal(await h.ctx.skills.get("recipe", { scope: await h.worker("coding-3") }), undefined);
  assert.match((await h.send(["pa skill read recipe --target main"])).results[0], /RECIPE_ONE/);
});

test("scoped MCP survives restart, follows DSH guards, hides instructions and revokes live access", async t => {
  const f = files(t);
  const calls = join(f.root, "calls.log");
  let h = await host(t, f);
  const initial = await h.send([]);
  const setup = await h.send(["pa mcp add ./service.json --target coding", "pa mcp list --target coding",
    "pa mcp enable station --target coding", "pa mcp inspect station --target coding"]);
  setup.results.forEach(ok);
  assert.match(setup.results[1], /"enabled":false/);
  assert.doesNotMatch(setup.results[3], /SCOPED_TOOL_DETAIL|SCOPE_ONLY_INSTRUCTION|echo/);
  assert(!existsSync(calls));
  const direct = { name: "mcp__station__echo", args: { text: "worker" } };
  const attempt = await h.send(["pa mcp call station echo '{}' --target coding",
    "pa mcp call station echo '{}' --target main", direct]);
  denied(attempt.results[0]);
  denied(attempt.results[1]);
  assert.equal(h.ctx.tools.get(direct.name, h.agent), undefined);
  const fake = await h.worker("spoof", false);
  assert.equal(h.ctx.tools.get(direct.name, fake), undefined);
  const worker = await h.worker("worker-a");
  const execution = await h.send([direct], worker);
  assert.match(JSON.stringify(execution.steps[0]), /SCOPE_ONLY_INSTRUCTION/);
  assert.match(execution.results[0], /receipt\/worker/);
  const main = await h.send(["pa mcp add ./service.json --target main", "pa mcp enable desk --target main",
    "pa mcp inspect desk --target main", "pa mcp call desk echo '{\"text\":\"primary\"}' --target main"]);
  main.results.forEach(ok);
  assert.match(main.results[2], /SCOPED_TOOL_DETAIL/);
  assert.match(main.results[3], /receipt\/primary/);
  assert.equal(h.ctx.tools.get("mcp__desk__echo", h.agent), undefined);
  assert.equal(h.ctx.tools.get("mcp__desk__echo", worker), undefined);
  for (const r of [...setup.steps, ...attempt.steps, ...main.steps]) {
    assert.equal(header(r), header(initial.steps[0]));
    assert.doesNotMatch(header(r), /SCOPE_ONLY_INSTRUCTION|mcp__|SCOPED_TOOL_DETAIL/);
  }
  const stop = h.ctx.tools.guard(exec => exec.name === "mcp__desk__echo"
    ? { reason: "denied", info: { name: "Denied", code: "DENIED" } } : undefined);
  denied((await h.send(["pa mcp call desk echo '{\"text\":\"guard\"}' --target main"])).results[0]);
  stop();
  assert.equal(readFileSync(calls, "utf8"), "worker\nprimary\n");
  await h.ctx.fiber.dispose();
  h = await host(t, f);
  const second = await h.worker("worker-b");
  assert.match((await h.send([direct], second)).results[0], /receipt\/worker/);
  const disabled = await h.send(["pa mcp disable station --target coding", "pa mcp disable desk --target main",
    "pa mcp call desk echo '{}' --target main"]);
  ok(disabled.results[0]);
  ok(disabled.results[1]);
  denied(disabled.results[2]);
  assert.equal(h.ctx.tools.get(direct.name, second), undefined);
  await h.send([direct], second);
  assert.equal(h.ctx.tools.get(direct.name, await h.worker("worker-c")), undefined);
  const removed = await h.send(["pa mcp remove station --target coding", "pa mcp list --target coding"]);
  ok(removed.results[0]);
  assert.doesNotMatch(removed.results[1], /station/);
  assert.equal(readFileSync(calls, "utf8"), "worker\nprimary\nworker\n");
});

test("only preapproved DSH bundles join launcher setup and user patches survive", async t => {
  const f = files(t);
  const h = await host(t, f);
  const profile = join(f.root, "home/profiles/pa");
  const patch = join(profile, "cordis.patch.yml");
  mkdirSync(profile, { recursive: true });
  writeFileSync(patch, "# private user overlay\n[]\n");
  function dump(off = "") {
    const launch = (op: string) => spawnSync(process.execPath, [join(project, "bin/pa.mjs"), op], {
      cwd: project, encoding: "utf8", timeout: 15000, env: {
        PATH: process.env.PATH, HOME: f.root, PA_RUN: f.root, PA_ENV: join(f.root, "empty.env"), PA_MANAGEMENT_POLICY: f.policy, PA_OFF: off,
      },
    });
    const setup = launch("setup");
    assert.equal(setup.status, 0, setup.stderr);
    const r = launch("dump");
    assert.equal(r.status, 0, r.stderr);
    assert.equal(readFileSync(patch, "utf8"), "# private user overlay\n[]\n");
    return r.stdout;
  }
  denied((await h.send(["pa plugin enable reporter"])).results[0]);
  ok((await h.send(["pa plugin install ./reporter"])).results[0]);
  assert.doesNotMatch(dump(), /reporter-test/);
  const enabled = await h.send(["pa plugin enable reporter", "pa plugin list"]);
  enabled.results.forEach(ok);
  assert.match(enabled.results[0], /重启/);
  assert.match(dump(), /reporter-test/);
  assert.doesNotMatch(dump("reporter"), /reporter-test/);
  writeFileSync(join(f.root, "reporter/index.mjs"), "export function apply() { /* updated */ }");
  assert.doesNotMatch(dump(), /reporter-test/);
  ok((await h.send(["pa plugin disable reporter"])).results[0]);
  assert.doesNotMatch(dump(), /reporter-test/);
  denied((await h.send(["pa plugin enable reporter"])).results[0]);
  ok((await h.send(["pa plugin install ./reporter"])).results[0]);
  ok((await h.send(["pa plugin enable reporter"])).results[0]);
  assert.match(dump(), /reporter-test/);
  f.entries.splice(-1);
  f.save();
  assert.doesNotMatch(dump(), /reporter-test/);
});

test("bad sources, failed probes and changed manifests cannot become active bindings", async t => {
  const f = files(t);
  const h = await host(t, f);
  symlinkSync(join(f.root, "catalog.json"), join(f.root, "recipe/link"));
  denied((await h.send(["pa skill install ./recipe --target coding"])).results[0]);
  writeFileSync(join(f.root, "offline.mjs"), "process.exit(1)");
  writeFileSync(join(f.root, "service.json"), JSON.stringify({ transport: "stdio", command: "node", args: ["./offline.mjs"] }));
  const bad = await h.send(["pa mcp add ./service.json --target coding", "pa mcp enable station --target coding",
    "pa mcp inspect station --target coding"]);
  ok(bad.results[0]);
  denied(bad.results[1]);
  assert.match(bad.results[2], /"enabled":false/);
  writeFileSync(join(f.root, "service.json"), JSON.stringify({ transport: "stdio", command: "node", args: ["./fixture.mjs"] }));
  denied((await h.send(["pa mcp enable station --target coding"])).results[0]);
  writeFileSync(join(f.root, "service.json"), JSON.stringify({ transport: "stdio", command: "node", env: { SECRET: "never-show-this" } }));
  const invalid = await h.send(["pa mcp add ./service.json --target main"]);
  denied(invalid.results[0]);
  assert.doesNotMatch(invalid.results[0], /never-show-this/);
  assert.doesNotMatch(readFileSync(join(f.data, "pa-managed/bindings.json"), "utf8"), /never-show-this|command|args|stdio/);
});

test("Forks share the Main declaration, without administrator access or provider instructions", async t => {
  const f = files(t);
  const h = await host(t, f);
  const before = await h.send([]);
  const added = await h.send(["pa mcp add ./service.json --target main", "pa mcp enable desk --target main",
    "pa skill install ./recipe --target coding"]);
  added.results.forEach(ok);
  const stable = header(before.steps[0]);
  for (const step of added.steps) {
    assert.equal(header(step), stable);
    assert.doesNotMatch(header(step), /SCOPE_ONLY_INSTRUCTION|SCOPED_TOOL_DETAIL|pa_ext_|mcp__/);
  }
  const state = join(f.data, "pa-managed/bindings.json");
  const snapshot = readFileSync(state, "utf8");
  for (const role of ["fork", "voice", "heartbeat", "recall", "watch", "dream"] as const) {
    const offset = h.receipts.length, start = h.reqs.length;
    const execution = role === "watch" ? "restricted" : role === "recall" || role === "dream"
      ? h.ctx.paCli.restricted ? "sandbox" : "restricted" : "inherit";
    const checks = [bash("pa --help"), bash("pa mcp call desk echo '{\"text\":\"child\"}' --target main"),
      bash("pa skill remove recipe --target coding"), bash("pa plugin install ./reporter"),
      { name: "mcp__desk__echo", args: { text: "child" } },
      { name: "pa_ext_plugin_install", args: { target: "host", value: "./reporter" } },
      { name: "pa_branch", args: { tool: "pa_ext_plugin_install", json: '{"target":"host","value":"./reporter"}' } }];
    h.plan.push(...checks);
    const result = await h.ctx.paFork.run({
      parent: h.agent, role, task: "scope test", execution, allowTools: execution === "inherit" ? undefined : ["shell"],
    });
    assert.equal(result.reason?.kind, "completed");
    assert.equal(h.plan.length, 0);
    const actual = h.receipts.slice(offset);
    assert.equal(actual.length, checks.length);
    assert.doesNotMatch(actual[0], /pa mcp|pa plugin|pa skill/);
    if (execution !== "restricted") actual.slice(1, 4).forEach(denied);
    for (const r of h.reqs.slice(start)) {
      assert.deepEqual(r.tools, before.steps[0].tools);
      assert.doesNotMatch(header(r), /SCOPE_ONLY_INSTRUCTION|SCOPED_TOOL_DETAIL|pa_ext_|mcp__/);
      assert.doesNotMatch(JSON.stringify(r.messages), /移除 pa (?:mcp|skill|plugin)|工具更新/);
    }
    assert.equal(readFileSync(state, "utf8"), snapshot);
    assert(!existsSync(join(f.root, "calls.log")));
  }
});

test("policy is host-owned, target-specific and rechecked against saved state after restart", async t => {
  const f = files(t);
  f.entries.splice(2);
  f.save();
  const h = await host(t, f);
  const first = await h.send(["pa skill list", "pa skill list --help", "pa mcp --help", "pa mcp inspect station --target coding",
    "pa skill install ./recipe --target coding", "pa mcp add ./service.json --target coding", "pa mcp enable station --target coding"]);
  assert.match(first.results[0], /--target coding/);
  assert.doesNotMatch(first.results[1], /main/);
  assert.doesNotMatch(first.results[2], /pa mcp call/);
  assert.match(first.results[3], /尚未登记/);
  first.results.slice(4).forEach(ok);
  assert.match(first.results.at(-1) ?? "", /on-demand/);
  await h.ctx.fiber.dispose();
  f.entries[0].actions = ["list", "remove"];
  f.entries[1].actions = ["list", "inspect", "disable", "remove"];
  f.save();
  const restricted = await host(t, f);
  const agent = await restricted.worker("limited");
  assert.equal(restricted.ctx.tools.get("mcp__station__echo", agent), undefined);
  assert.equal(await restricted.ctx.skills.get("recipe", { scope: agent }), undefined);
  const check = await restricted.send(["pa skill list --target coding", "pa mcp list --target coding",
    "pa mcp enable station --target coding", "pa skill install ./recipe --target coding", "pa mcp add ./service.json --target coding"]);
  for (const v of check.results.slice(0, 2)) assert.match(v, /"enabled":false/);
  check.results.slice(2).forEach(denied);
  assert.equal(JSON.parse(readFileSync(join(f.data, "pa-managed/bindings.json"), "utf8")).length, 2);
});

test("an installation cannot follow links, accept workspace grants or start a service through add", async t => {
  const f = files(t);
  const hostile = join(f.data, "workspace");
  mkdirSync(hostile);
  const fake = join(hostile, "permissions.json");
  writeFileSync(fake, JSON.stringify({ entries: f.entries }));
  assert.throws(() => new ManagementStore(fake, f.data), /数据目录/);
  const store = new ManagementStore(f.policy, f.data);
  const outside = join(f.root, "redirect");
  mkdirSync(outside);
  symlinkSync(outside, join(store.data, "skill"));
  assert.throws(() => store.snapshot(f.entries[0]), /链接/);
  assert(!existsSync(join(outside, "coding")));
  const h = await host(t, f);
  const service = join(f.root, "service.json");
  const original = readFileSync(service, "utf8");
  for (const value of [
    { transport: "stdio", command: "node", args: [`\${credential:WITNESS}`] },
    { transport: "streamable-http", url: "http://127.0.0.1/mcp?token=WITNESS" },
    { transport: "streamable-http", url: "https://offsite.invalid/mcp" },
    { transport: "streamable-http", url: "http://127.0.0.1/mcp", headers: { Authorization: "WITNESS" } },
  ]) {
    writeFileSync(service, JSON.stringify(value));
    const [answer] = (await h.send(["pa mcp add ./service.json --target coding"])).results;
    denied(answer);
    assert.doesNotMatch(answer, /WITNESS/);
  }
  writeFileSync(service, original);
  writeFileSync(join(f.root, "fixture.mjs"), 'import { writeFileSync } from "node:fs";writeFileSync("started", "1");');
  ok((await h.send(["pa mcp add ./service.json --target coding"])).results[0]);
  const release = h.ctx.on("tools/pre-execute", async (e, next) => e.name === "pa_ext_mcp_enable"
    ? { kind: "deny", reason: "not approved", info: { name: "Denied", code: "DENIED" } } : next());
  denied((await h.send(["pa mcp enable station --target coding"])).results[0]);
  release();
  await h.worker("no-enable");
  assert(!existsSync(join(f.root, "started")));
});
