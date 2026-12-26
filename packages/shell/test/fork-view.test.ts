import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { Context } from "@deepseek-ai/cordis";
import {
  LlmAdapter,
  ToolCallId,
  createUserMessage,
  type StreamChunk,
  type RequestMessage,
} from "@deepseek-ai/dsh-llm";
import { SessionId } from "@deepseek-ai/dsh-session";
import { defineTool } from "@deepseek-ai/dsh-tools";
import { installHost } from "./host.ts";
import { installCli } from "../src/cli.ts";
import { foldForkTask, forkReminders } from "../src/fork-view.ts";

type Request = Parameters<LlmAdapter["stream"]>[0];
type Step = { name: string; args?: object; before?: () => void };
const msg = (text: string) => createUserMessage({ source: { kind: "user" }, content: [{ type: "text", text }] });
const ipc = (command: string): Step => ({ name: "shell", args: { description: "test", command } });
const alias = (tool: string, json = "{}"): Step => ({ name: "pa_branch", args: { tool, json } });
const last = (requests: Request[]) => requests.at(-1) ?? assert.fail("missing model request");
const body = (r: Request) => JSON.stringify(r.messages.map((m) => m.content));
const header = (r: Request) => JSON.stringify(r.tools);

async function host(t: TestContext) {
  const ctx = new Context();
  t.after(async () => {
    await ctx.fiber.dispose();
  });
  t.mock.method(globalThis, "fetch", async () => {
    throw Error("no network");
  });
  await installHost(ctx);
  await ctx
    .plugin({
      inject: ["tools", "agents", "llm"],
      apply(scope: Context) {
        installCli(scope, { shellPath: "/bin/bash" });
      },
    })
    .await();
  const calls: string[] = [],
    actual: string[] = [],
    requests: Request[] = [],
    results: { id: string; failed: boolean; text: string }[] = [];
  const plan: Step[] = [];
  const record = (name: string, title = name) =>
    defineTool({
      name,
      description: title,
      parameters: { text: { type: "string" }, ref: { type: "string" } },
      output: { schema: { type: "string" }, render: (_, value: string) => [{ type: "text", text: value }] },
      execute: async (_, exec) => {
        actual.push(name);
        return "ACK " + name + " " + String(exec.agent?.session.id);
      },
    });
  for (const name of [
    "coding",
    "send_message",
    "browser",
    "im_send",
    "journal_write",
    "journal_read",
    "discussion",
    "send",
    "watch",
    "web_search",
    "pa_read",
    "memory_deep_search",
    "source_read",
    "bash",
    "exec_command",
  ])
    ctx.tools.register(record(name));
  let admitted = false;
  ctx.tools.register(record("calendar"), { when: () => admitted });
  ctx.on("session/event", (s, e) => {
    if (e.type === "tool/result")
      results.push({ id: s.id, failed: !!e.data.message.isError, text: JSON.stringify(e.data.message.content) });
  });
  class Adapter extends LlmAdapter {
    override async resolveModel(provider: string, model: string) {
      return { provider, id: model, name: model };
    }
    async *stream(request: Request): AsyncIterable<StreamChunk> {
      requests.push(request);
      const op = plan.shift();
      if (op) {
        op.before?.();
        calls.push(op.name);
        yield { type: "block-start", index: 0, blockType: "tool-call" };
        yield {
          type: "block-end",
          index: 0,
          block: {
            type: "tool-call",
            id: ToolCallId("call_" + calls.length),
            name: op.name,
            arguments: JSON.stringify(op.args ?? {}),
          },
        };
        yield { type: "finish", reason: { kind: "tool-calls" } };
        return;
      }
      yield { type: "block-start", index: 0, blockType: "text" };
      yield { type: "block-end", index: 0, block: { type: "text", text: "done" } };
      yield { type: "finish", reason: { kind: "stop" } };
    }
  }
  ctx.llm.registerAdapter(["fake"], new Adapter());
  const { agent: parent } = await ctx.agents.create({
    sessionId: SessionId("pa-main"),
    agentOptions: { provider: "fake", model: "test" },
  });
  const send = async (text: string) => {
    parent.steer(msg(text));
    await parent.whenIdle();
    assert.equal(requests.at(-1)?.sessionId, parent.session.id);
    assert.equal(plan.length, 0);
    return last(requests);
  };
  return {
    ctx,
    requests,
    calls,
    actual,
    results,
    record,
    parent,
    plan,
    send,
    grant(value: boolean) {
      admitted = value;
    },
  };
}

test(
  "cold and warm Fork declarations equal Main, restricted calls fail before any business effect",
  async (t) => {
    const { ctx, parent, requests, plan, results, send, actual } = await host(t);
    const passive = ctx.paCli.restricted ? "sandbox" : "restricted";
    const cold = await ctx.paFork.run({
      parent,
      role: "recall",
      task: "cold",
      execution: passive,
      allowTools: ["memory_deep_search"],
    });
    assert.equal(cold.reason?.kind, "completed");
    const root = await send("first");
    const expected = header(root);
    assert.equal(header(requests[0]), expected);
    assert.match(expected, /im_send/);
    assert.ok(!ctx.tools.get("pa_branch", parent));
    for (const role of ["fork", "voice", "heartbeat", "recall", "watch", "dream"] as const) {
      const restricted = role === "recall" || role === "watch" || role === "dream";
      const runtime = role === "watch" ? "restricted" : restricted ? passive : "inherit";
      const initial = requests.length,
        start = results.length;
      const f = await ctx.paFork.create({
        parent,
        role,
        execution: runtime,
        history: role === "watch" ? "snapshot" : "full",
        // Only Watch uses pa_read in the standard role profiles. Continue
        // attempting to grant command tools to exercise the transport filter.
        allowTools: restricted
          ? ["memory_deep_search", ...(role === "watch" ? ["pa_read"] : []), "bash", "shell", "exec_command"]
          : undefined,
      });
      try {
        if (restricted) {
          assert.equal(ctx.tools.get("im_send", f.agent), undefined);
          assert.equal(ctx.tools.get("bash", f.agent), undefined);
          assert.equal(ctx.tools.get("coding", f.agent), undefined);
          if (runtime === "restricted") assert.equal(ctx.tools.get("shell", f.agent), undefined);
          plan.push(
            { name: "im_send", args: { text: "attempt" } },
            { name: "coding" },
            { name: "send_message" },
            { name: "journal_write" },
            { name: "browser" },
            { name: "bash" },
            { name: "exec_command" },
            alias("im_send"),
            alias("coding"),
            alias("pa_branch"),
            alias("journal_write"),
          );
          if (runtime === "restricted") plan.push(ipc("pa im send"));
        }
        const answer = await f.run({ task: "role " + role });
        assert.equal(answer.reason?.kind, "completed", role + " " + JSON.stringify(answer.reason));
        assert.equal(plan.length, 0);
        const local = requests.slice(initial);
        assert.ok(local.length);
        for (const r of local) {
          assert.equal(header(r), expected, role);
          assert.doesNotMatch(body(r), /工具更新|移除 pa calendar/);
          assert.ok(body(r).includes("Permissions: " + role));
        }
        if (restricted) {
          assert.equal(results.length - start, runtime === "restricted" ? 12 : 11);
          for (const r of results.slice(start)) assert.ok(r.failed, r.text);
        }
      } finally {
        await f.dispose();
      }
    }
    assert.deepEqual(actual, []);
    t.diagnostic(
      JSON.stringify({ roles: 6, requests: requests.length, denied: results.length, sideEffects: actual }),
    );
    plan.push({ name: "im_send", args: { text: "ok", to: "elsewhere" } }, { name: "im_send", args: { text: "ok", progress: true } });
    await send("second");
    assert.deepEqual(actual, ["im_send"]);
  },
);

test("scoped Watch query, host guards, nested roles and in-step parent revocation", async (t) => {
  const { ctx, parent, send, plan, requests, actual, results } = await host(t);
  const root = await send("first");
  const f = await ctx.paFork.create({
    parent,
    role: "watch",
    execution: "restricted",
    allowTools: ["pa_read", "web_search", "source_read"],
  });
  t.after(() => f.dispose());
  const read = alias("pa_read");
  const blocked = alias("web_search");
  const guard = parent.ctx.tools.guard((e) => (e.name === "web_search" ? "no search" : undefined));
  let allow: undefined | (() => void);
  plan.push(read, blocked, {
    ...read,
    before() {
      allow = parent.ctx.tools.restrict({ deny: ["pa_read"] });
    },
  });
  await f.run({ task: "watch" });
  assert.deepEqual(actual, ["pa_read"]);
  assert.equal(results.length, 3);
  assert.match(results[0].text, /ACK pa_read pa-watch-/);
  assert.ok(results[1].failed && results[2].failed);
  assert.ok(requests.slice(1).every((r) => header(r) === header(root)));
  const g = await ctx.paFork.create({
    parent: f.agent,
    role: "watch",
    execution: "inherit",
    allowTools: ["pa_read", "shell", "im_send", "coding", "web_search"],
  });
  try {
    assert.equal(ctx.paFork.info(g.agent)?.execution, "restricted");
    assert.ok(!ctx.tools.get("shell", g.agent));
    plan.push(alias("im_send"), ipc("pa im send"), { name: "coding" }, read, blocked);
    await g.run({ task: "nested" });
    assert.deepEqual(actual, ["pa_read"]);
    assert.equal(results.length, 8);
    assert.ok(results.slice(3).every((r) => r.failed));
  } finally {
    await g.dispose();
  }
  allow?.();
  guard();
  plan.push(read);
  await f.run({ task: "again" });
  assert.deepEqual(actual, ["pa_read", "pa_read"]);
  assert.match(body(last(requests)), /新增 .*pa_read/);
  t.diagnostic(
    JSON.stringify({
      attempts: results.length,
      executed: actual,
      denied: results.filter((r) => r.failed).length,
    }),
  );
});

test(
  "same session contract changes survive across turns, no false migration from parent",
  async (t) => {
    const { parent, ctx, send, requests, grant } = await host(t);
    grant(true);
    await send("main");
    const f = await ctx.paFork.create({ parent, role: "heartbeat" });
    t.after(() => f.dispose());
    await f.run({ task: "one" });
    const first = body(last(requests));
    assert.doesNotMatch(first, /工具更新/);
    grant(false);
    await f.run({ task: "two" });
    assert.match(body(last(requests)), /移除 (pa )?calendar/);
    await f.run({ task: "three" });
    assert.equal(body(last(requests)).match(/移除 (pa )?calendar/g)?.length, 1);
    grant(true);
    await f.run({ task: "four" });
    assert.match(body(last(requests)), /新增 (pa )?calendar/);
    assert.doesNotMatch(body(await send("main still active")), /移除 (pa )?calendar/);
  },
);

test("an extra restricted read keeps its real schema after the CLI prefix and cannot use another role's alias", async (t) => {
  const { ctx, parent, send, requests, plan, results, actual } = await host(t);
  const main = await send("first");
  for (const role of ["recall", "dream"] as const) {
    const start = requests.length;
    plan.push(alias("pa_read"), { name: "pa_read" }, ipc("pa read"));
    const answer = await ctx.paFork.run({
      parent,
      role,
      task: "extra read",
      execution: "restricted",
      allowTools: ["memory_deep_search", "pa_read"],
    });
    assert.equal(answer.reason?.kind, "completed");
    assert.equal(plan.length, 0);
    assert.ok(requests.length > start);
    for (const request of requests.slice(start)) {
      assert.deepEqual(request.tools?.slice(0, -1), main.tools);
      assert.equal(request.tools?.at(-1)?.name, "pa_read");
    }
    assert.deepEqual(results.slice(-3).map(r => r.failed), [true, false, true]);
  }
  assert.deepEqual(actual, ["pa_read", "pa_read"]);
});

test("sandbox IPC, aliases and nested roles use current scope, not Main's advertised names", async (t) => {
  const { ctx, parent, plan, results, actual, send } = await host(t);
  if (!ctx.paCli.restricted) {
    t.skip("bwrap required");
    return;
  }
  ctx.provide(
    "paMemoryCommands" as never,
    {
      routes: { journal_read: "journal read", journal_write: "journal write", memory_deep_search: "mem deep" },
      help: {},
      changes: {},
      finished: () => false,
    } as never,
  );
  await send("begin");
  const f = await ctx.paFork.create({
    parent,
    role: "recall",
    execution: "sandbox",
    allowTools: ["journal_read"],
  });
  t.after(() => f.dispose());
  const blocked = [
    'pa im send \'{"text":"test"}\'',
    "pa journal write",
    "pa msg post T-1 '{}'",
    "pa topic ls",
    "pa msg send",
    "pa heartbeat pause",
    "pa watch",
    "pa web search",
    "pa mem save-result",
    "pa node script",
    "pa todo",
  ];
  plan.push(ipc("pa --help"), ipc("pa journal read"), ...blocked.map(ipc), {
    ...ipc("pa journal read"),
    before: () => {
      parent.ctx.tools.restrict({ deny: ["journal_read"] });
    },
  });
  await f.run({ task: "probe" });
  assert.equal(plan.length, 0);
  assert.match(results[0].text, /pa journal read/);
  assert.doesNotMatch(results[0].text, /pa im send|pa journal write|pa watch/);
  assert.match(results[1].text, /ACK journal_read pa-recall/);
  assert.equal(results.length, blocked.length + 3);
  for (const r of results.slice(2)) assert.match(r.text, /DENIED|操作未获授权|命令不可见/, r.text);
  const child = await ctx.paFork.create({
    parent: f.agent,
    role: "heartbeat",
    allowTools: ["im_send", "journal_read", "journal_write"],
  });
  try {
    assert.equal(ctx.paFork.info(child.agent)?.execution, "sandbox");
    plan.push(ipc("pa im send"), ipc("pa journal read"), ipc("pa journal write"), alias("journal_write"));
    await child.run({ task: "nested" });
    assert.equal(plan.length, 0);
    for (const r of results.slice(-4, -1)) assert.match(r.text, /DENIED|操作未获授权/, r.text);
    assert.ok(results.at(-1)?.failed);
  } finally {
    await child.dispose();
  }
  assert.deepEqual(actual, ["journal_read"]);
  t.diagnostic(JSON.stringify({ ipcQueries: results.length, denied: blocked.length + 5, executed: actual }));
});

test("local Watch source binding survives the shared header and is revoked before a queued call", async (t) => {
  const { ctx, parent, plan, send, requests, results, actual } = await host(t);
  const m = await send("messages");
  const refs: string[] = [];
  let release: undefined | (() => void);
  const w = await ctx.paFork.create({
    parent,
    role: "watch",
    execution: "restricted",
    allowTools: ["web_search"],
    setup(scope, agent) {
      release = scope.tools.register(
        defineTool({
          name: "source_read",
          description: "batch refs",
          parameters: { ref: { type: "string", required: true } },
          output: { schema: { type: "string" }, render: (_, text: string) => [{ type: "text", text }] },
          async execute({ ref }, exec) {
            if (ref !== "desk:1" || exec.agent !== agent) throw Error("wrong ref");
            refs.push(ref);
            return "OK";
          },
        }),
        { when: ({ agent: caller }) => caller === agent },
      );
    },
  });
  t.after(() => w.dispose());
  const allowed = alias("source_read", '{"ref":"desk:1"}');
  plan.push(
    { name: "pa_branch", args: { tool: "source_read" } },
    allowed,
    alias("source_read", '{"ref":"desk:2"}'),
    alias("source_read", "[]"),
    alias("source_read", "{"),
    alias("daylog_turn"),
    alias("memory_deep_search"),
    { ...allowed, before: () => release?.() },
  );
  await w.run({ task: "batch" });
  assert.equal(plan.length, 0);
  assert.deepEqual(actual, []);
  assert.deepEqual(refs, ["desk:1"]);
  assert.match(results[0].text, /batch refs/);
  assert.match(results[1].text, /OK/);
  assert.equal(results.length, 8);
  assert.ok(results.slice(2).every((r) => r.failed));
  assert.ok(requests.every((r) => header(r) === header(m)));
  assert.doesNotMatch(header(m), /batch refs/);
});

test("a masked global bash stays masked and a delegated local bash cannot outlive its parent registration", async (t) => {
  const { ctx, parent, plan, results, actual, send, record } = await host(t);
  await send("first");
  const denied = await ctx.paFork.create({
    parent,
    role: "heartbeat",
    setup(scope) {
      scope.tools.restrict({ deny: ["bash"] });
    },
  });
  try {
    plan.push(ipc("true"), { name: "bash" });
    await denied.run({ task: "test inherited denial" });
    assert.equal(results.length, 2);
    assert.ok(results.every((r) => r.failed));
    assert.deepEqual(actual, []);
  } finally {
    await denied.dispose();
  }
  parent.ctx.tools.restrict({ deny: ["bash"] });
  const remove = parent.ctx.tools.register(record("bash", "local"));
  const local = await ctx.paFork.create({ parent, role: "heartbeat" });
  try {
    plan.push(ipc("true"), { ...ipc("true"), before: () => remove() });
    await local.run({ task: "check withdrawal" });
    assert.equal(results.length, 4);
    assert.match(results[2].text, /ACK bash pa-heartbeat/);
    assert.ok(results[3].failed);
    assert.deepEqual(actual, ["bash"]);
  } finally {
    await local.dispose();
  }
});

test("runtime snapshot projection preserves changed policy, identity, custom instructions, and untrusted lookalikes", () => {
  const identity = "You are the root agent.";
  const help = '\n\nTo message other agents, use send_message({ agent: "<agent-name>", message: "..." }).';
  const snapshot = (who: string, rule: string) =>
    ({
      ...msg("runtime " + rule + " " + who),
      source: {
        kind: "runtime-context",
        form: "snapshot",
        sections: [
          { name: "policy", text: rule },
          { name: "subagent:identity", text: who },
        ],
      },
    }) as unknown as RequestMessage;
  const parent = snapshot(identity + help, "workspace-write");
  const scoped = snapshot(identity, "workspace-write");
  const policy = snapshot(identity, "read-only");
  const changed = snapshot("new role", "workspace-write");
  const untrusted = msg("runtime workspace-write " + identity);
  for (const m of [policy, changed, untrusted]) assert.deepEqual(forkReminders([parent, m]), [parent, m]);
  const shortened = forkReminders([parent, scoped]);
  assert.equal(shortened[0], parent);
  assert.match(JSON.stringify(shortened[1].content), /本分支无 send_message/);
  assert.equal(forkReminders([scoped])[0], scoped);
});

test("sibling branches differ only in their last message, and later steps extend the first", async (t) => {
  const { ctx, parent, requests, plan, send } = await host(t);
  await send("first");
  const text = (m: RequestMessage) => JSON.stringify([m.role, m.content]);
  const watch = (task: string) => ctx.paFork.run({
    parent, role: "watch", task, execution: "restricted", allowTools: ["memory_deep_search"] });
  const mark = requests.length;
  assert.equal((await watch("task one")).reason?.kind, "completed");
  plan.push({ name: "memory_deep_search" });
  assert.equal((await watch("task two")).reason?.kind, "completed");
  const [one, two, again] = requests.slice(mark).map(r => r.messages.map(text));
  assert.equal(one.length, two.length);
  assert.deepEqual(one.slice(0, -1), two.slice(0, -1));
  for (const [last, task] of [[one.at(-1), "task one"], [two.at(-1), "task two"]] as const) {
    assert.match(last ?? "", /Permissions: watch.*task (one|two)"\}\]\]$/, "the task comes last");
    assert.ok(last?.includes(task));
  }
  assert.deepEqual(again.slice(0, two.length), two, "a second step replays the first request unchanged");
  assert.ok(again.length > two.length);
  // Main moved on. The history the earlier branches saw is still a prefix.
  await send("second");
  const next = requests.length;
  await watch("task three");
  const three = requests[next].messages.map(text);
  assert.deepEqual(three.slice(0, one.length - 1), one.slice(0, -1));
});

test("folding keeps anything that is not setup for the task in place", () => {
  const from = (kind: string, text: string) => ({ ...msg(text), source: { kind } }) as unknown as RequestMessage;
  const notice = { role: "user", content: [{ type: "text", text: "notice" }] } as RequestMessage;
  const task = from("pa-fork-task", "task"), env = from("runtime-context", "env"), user = msg("hello");
  assert.deepEqual(foldForkTask([env, user, notice]), [env, user, notice]);
  assert.deepEqual(foldForkTask([user, task]), [user, task]);
  const folded = foldForkTask([user, task, env, notice, user, notice]);
  assert.deepEqual(folded.map(m => m.content.map(b => b.type === "text" ? b.text : b.type)),
    [["hello"], ["env\n\n", "notice\n\n", "task"], ["hello"], ["notice"]]);
  assert.equal(folded[1].id, task.id);
});
