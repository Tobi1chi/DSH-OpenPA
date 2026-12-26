import assert from "node:assert/strict";
import { channel } from "node:diagnostics_channel";
import { mkdtempDisposableSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { setImmediate as nextTick, setTimeout as delay } from "node:timers/promises";
import { test, type TestContext } from "node:test";
import { Context } from "@deepseek-ai/cordis";
import DefaultModel from "@deepseek-ai/dsh-agent-default-model";
import Compaction from "@deepseek-ai/dsh-compaction-basic";
import TokenMeter from "@deepseek-ai/dsh-token-meter";
import { LlmAdapter, ToolCallId, type StreamChunk } from "@deepseek-ai/dsh-llm";
import { SessionId } from "@deepseek-ai/dsh-session";
import * as persistence from "@deepseek-ai/dsh-session-persistence-jsonl";
import * as subagentTool from "@deepseek-ai/dsh-tool-subagent";
import { defineTool } from "@deepseek-ai/dsh-tools";
import { createCore } from "@pa-agentmsg/core";
import * as agentmsg from "@pa-agentmsg/dsh";
import * as sense from "@pa-sense/dsh";
import { reflect } from "../../../modules/pa-agentmsg/packages/dsh/src/autonomy.ts";
import { mountBrief } from "../../../modules/pa-agentmsg/packages/dsh/src/review.ts";
import { registerDiscussion } from "../../../modules/pa-agentmsg/packages/dsh/src/tools.ts";
import { installCli } from "../../shell/src/cli.ts";
import { installHost, installMemory } from "../../shell/test/host.ts";

async function host(t: TestContext, cli = false) {
  const ctx = new Context();
  const tmp = mkdtempDisposableSync(join(tmpdir(), "pa-fork-spawn-"));
  t.after(async () => { await ctx.fiber.dispose(); tmp.remove(); });
  await ctx.plugin(persistence, { root: tmp.path }).await();
  await installHost(ctx);
  for (const name of ["fs-local", "working-directory", "subagent", "subagent-spawn-in-process",
    ...(cli ? ["subprocess-local", "bash-local", "shell-env", "tool-bash"] : [])]) {
    const mod = await import("@deepseek-ai/dsh-" + name);
    await ctx.plugin(mod.default ?? mod).await();
  }
  await ctx.plugin(subagentTool, { provider: "spawn", toolName: "coding" }).await();
  if (cli) {
    await ctx.plugin({ inject: ["tools", "agents", "llm"], apply(scope: Context) {
      installCli(scope, { shellPath: "/bin/bash" });
    } }).await();
    await installMemory(ctx, ":memory:");
    await ctx.plugin(sense, { dataDir: tmp.path }).await();
  }
  const { agent } = await ctx.agents.create({ sessionId: SessionId("pa-main"),
    agentOptions: { provider: "fake", model: "scripted" } });
  return { ctx, parent: agent, dataDir: join(tmp.path, "bus") };
}

function* reply(text: string): Generator<StreamChunk> {
  yield { type: "block-start", index: 0, blockType: "text" };
  yield { type: "block-end", index: 0, block: { type: "text", text } };
  yield { type: "finish", reason: { kind: "stop" } };
}

function* delegate(id: number): Generator<StreamChunk> {
  yield { type: "block-start", index: 0, blockType: "tool-call" };
  yield { type: "block-end", index: 0, block: { type: "tool-call", id: ToolCallId("code-" + id), name: "coding",
    arguments: JSON.stringify({ description: "check " + id, prompt: "measure " + id }) } };
  yield { type: "finish", reason: { kind: "tool-calls" } };
}

test("heartbeat joins DSH spawn, receives settlement and can delegate again without waking Main", { timeout: 10000 }, async t => {
  const { ctx, parent } = await host(t);
  const starts: string[] = [], ends: string[] = [], turns: string[] = [];
  const finished = [Promise.withResolvers<void>(), Promise.withResolvers<void>()];
  const workerViews: string[] = [];
  let mainCalls = 0, completedTurns = 0;
  ctx.on("subagent/start", info => { starts.push(info.parentSessionId); });
  ctx.on("subagent/end", info => { ends.push(info.stopReason); });
  ctx.on("session/event", (session, event) => {
    if (session.id.startsWith("pa-heartbeat-") && event.type === "turn/end") {
      // The first answer returns while a child is definitely still working.
      const signal = finished[completedTurns++];
      if (signal) void nextTick().then(signal.resolve);
    }
  });
  class Model extends LlmAdapter {
    async *stream(request: Parameters<LlmAdapter["stream"]>[0]): AsyncIterable<StreamChunk> {
      if (request.sessionId === parent.id) {
        mainCalls++;
        return yield* reply("main");
      }
      const view = JSON.stringify(request.messages);
      if (!request.sessionId?.startsWith("pa-heartbeat-")) {
        workerViews.push(view);
        const id = workerViews.length;
        await finished[id - 1]?.promise;
        return yield* reply("artifact-" + id + ".csv");
      }
      turns.push(view);
      if (turns.length === 1) return yield* delegate(1);
      if (turns.length === 3) return yield* delegate(2);
      yield* reply(turns.length === 5 ? "verified artifacts" : "waiting");
    }
  }
  ctx.llm.registerAdapter(["fake"], new Model());
  const result = await ctx.paFork.run({ parent, role: "heartbeat", task: "private heartbeat" });
  assert.equal(result.text, "verified artifacts");
  assert.equal(result.reason?.kind, "completed");
  assert.equal(starts.length, 2);
  assert.match(starts[0], /^pa-heartbeat-/);
  assert.equal(starts[0], starts[1]);
  assert.deepEqual(ends, ["completed", "completed"]);
  assert.doesNotMatch(workerViews.join(" "), /private heartbeat/);
  assert.match(turns[2], /artifact-1\.csv/);
  assert.match(turns[4], /artifact-2\.csv/);
  assert.equal(mainCalls, 0);
  assert.equal(parent.inbox.nextStep.length + parent.inbox.nextTurn.length, 0);
  assert.equal(parent.session.snapshotEvents().filter(e => e.type === "turn/start").length, 0);
});

test("a worker hitting its token limit reports that outcome to the heartbeat", { timeout: 10000 }, async t => {
  const { ctx, parent } = await host(t);
  const released = Promise.withResolvers<void>();
  const views: string[] = [];
  ctx.on("session/event", (session, event) => {
    if (session.id.startsWith("pa-heartbeat-") && event.type === "turn/end") released.resolve();
  });
  class Limited extends LlmAdapter {
    async *stream(request: Parameters<LlmAdapter["stream"]>[0]): AsyncIterable<StreamChunk> {
      if (!request.sessionId?.startsWith("pa-heartbeat-")) {
        await released.promise;
        yield { type: "finish", reason: { kind: "max-tokens" } };
        return;
      }
      views.push(JSON.stringify(request.messages));
      if (views.length === 1) return yield* delegate(1);
      yield* reply(views.length === 2 ? "waiting" : "incomplete");
    }
  }
  ctx.llm.registerAdapter(["fake"], new Limited());
  const result = await ctx.paFork.run({ parent, role: "heartbeat", task: "private heartbeat" });
  assert.equal(result.text, "incomplete");
  assert.match(views[2], /"stopReason":"max-tokens"/);
  assert.equal(parent.inbox.nextStep.length + parent.inbox.nextTurn.length, 0);
});

test("cancelling a heartbeat stops its own resident worker and keeps Main's worker running", { timeout: 10000 }, async t => {
  const { ctx, parent } = await host(t);
  const active = Promise.withResolvers<void>(), waiting = Promise.withResolvers<void>();
  const other = Promise.withResolvers<void>();
  const ended: string[] = [];
  let calls = 0;
  ctx.on("session/event", (session, event) => {
    if (session.id.startsWith("pa-heartbeat-") && event.type === "turn/end") waiting.resolve();
  });
  ctx.on("subagent/end", info => { if (info.parentSessionId !== parent.id) ended.push(info.stopReason); });
  class Blocking extends LlmAdapter {
    async *stream(request: Parameters<LlmAdapter["stream"]>[0]): AsyncIterable<StreamChunk> {
      if (request.sessionId?.startsWith("pa-heartbeat-")) {
        if (++calls === 1) return yield* delegate(1);
        return yield* reply("waiting");
      }
      if (JSON.stringify(request.messages).includes("unrelated")) {
        await other.promise;
      } else {
        active.resolve();
        await delay(4000, undefined, { signal: request.signal });
      }
      yield* reply("complete");
    }
  }
  ctx.llm.registerAdapter(["fake"], new Blocking());
  const stop = new AbortController();
  const mainWorker = await ctx.subagents.startActivation({ provider: "spawn", parent,
    signal: new AbortController().signal, prompt: [{ type: "text", text: "unrelated" }],
    delivery: "caller", label: "unrelated work" });
  try {
    const work = ctx.paFork.run({ parent, role: "heartbeat", task: "private heartbeat", signal: stop.signal });
    await Promise.all([active.promise, waiting.promise]);
    stop.abort();
    await assert.rejects(work, { name: "AbortError" });
    assert.deepEqual(ended, ["aborted"]);
    assert.ok(ctx.agents.get(mainWorker.childId));
    assert.equal(ctx.agents.get(parent.id), parent);
  } finally {
    other.resolve();
  }
  assert.equal((await mainWorker.result).stopReason, "completed");
});

test("CLI receipts anchor only this heartbeat's internal project and journal without double writes", { timeout: 20000 }, async t => {
  const { ctx, parent } = await host(t, true);
  let now = Date.parse("2026-12-21T18:00:00Z"), limit = 2, quiet = false;
  const contacted: string[] = [];
  const core = createCore({
    dbPath: ":memory:", background: true, heartbeatMinutes: 1, now: () => now,
    notificationSettings: () => ({ dailyNotifyCap: limit, quietHours: { enabled: quiet, start: "23:30", end: "07:30" } }),
    agents: [{ main: true, name: "主 PA", id: "main" }],
    transport: { status: () => "idle", wake: () => assert.fail("woke Main"), sendUser: () => assert.fail("real user") },
  });
  t.after(() => core.close());
  registerDiscussion(ctx, core, agent => agent === parent || ctx.paFork.isInherited(agent) ? "main" : undefined);
  const bus: Pick<Context["paAgentmsg"], "backgroundRoute" | "appendContext"> = {
    backgroundRoute: () => undefined,
    appendContext: ({ role, id, text, signal, beforeCommit }) =>
      ctx.paFork.appendResult(parent, role, id, text, { signal, beforeCommit }),
  };
  ctx.provide("paAgentmsg", bus as Context["paAgentmsg"]);
  ctx.paSense.register({
    id: "desk", label: "fixture", capabilities: { push: false, days: false, search: false, read: true },
    start(sink) { sink.state({ status: "connected" }); }, stop() {}, read: () => [],
    observe: () => ({ at: new Date(now - 10).toISOString(), state: { application: "quiet-app" } }),
  });
  ctx.tools.register(defineTool({
    name: "im_send", description: "fake delivery",
    parameters: { text: { type: "string", required: true } },
    output: { schema: { type: "string" }, render: (_, text) => [{ type: "text", text }] },
    async execute({ text }) { contacted.push(text); return text === "pending" ? "排队中" : "已送达（模拟）"; },
  }));
  const commands = [
    `pa topic create '{"title":"Capture","body":"motivation, a.csv"}' --json && pa journal write '{"content":"first note"}' --json`,
    `pa msg post T-1 '{"body":"verified b.csv"}' --json && pa im send '{"text":"hello"}' --json && pa im send '{"text":"pending"}' --json`,
    `pa topic create '{"title":"Capture","body":"next c.csv"}' --json && pa topic create '{"title":"Capture","body":"next c.csv"}' --json
pa im send '{"text":"over-limit"}' --json`,
    `pa topic create '{"shared":true,"title":"shared","body":"shared text"}' --json
pa im send '{"text":"during-quiet-hours"}' --json`,
    `pa topic create '{"title":"A","body":"path a"}' --json && pa topic create '{"title":"B","body":"path b"}' --json
pa im send '{"text":"permitted"}' --json`,
  ];
  const answers = [
    { topic: "T-1", journal: "restating first note" }, { topic: "m-2" },
    { topic: { id: "T-1", version: 1, message: "m-3", body: "restating next c.csv" } },
    { topic: "T-2" }, { topic: "m-5" },
  ];
  const topics: string[] = [];
  const observe = (value: unknown) => {
    const e = value as { action: string; topicId: string; messageId: string };
    if (e.action === "heartbeat.topic") topics.push(`${e.topicId}/${e.messageId}`);
  };
  channel("pa.trace").subscribe(observe);
  t.after(() => { channel("pa.trace").unsubscribe(observe); });
  const frames: string[] = [], toolResults: string[] = [];
  ctx.on("session/event", (session, event) => {
    if (session.id.startsWith("pa-heartbeat-") && event.type === "tool/result")
      toolResults.push(JSON.stringify(event.data.message.content));
  });
  let calls = 0;
  class Model extends LlmAdapter {
    async *stream(request: Parameters<LlmAdapter["stream"]>[0]): AsyncIterable<StreamChunk> {
      assert.match(request.sessionId ?? "", /^pa-heartbeat-/);
      const index = Math.floor(calls / 2);
      if (++calls % 2 === 0) return yield* reply(JSON.stringify({ result: "done", ...answers[index] }));
      frames.push(JSON.stringify(request.messages));
      yield { type: "block-start", index: 0, blockType: "tool-call" };
      yield { type: "block-end", index: 0, block: { type: "tool-call", id: ToolCallId(`shell-${index}`), name: "shell",
        arguments: JSON.stringify({ description: "demo", command: commands[index] }) } };
      yield { type: "finish", reason: { kind: "tool-calls" } };
    }
  }
  ctx.llm.registerAdapter(["fake"], new Model());
  for (const expected of ["T-1", "T-1", "T-1", "T-1", "T-3"]) {
    now += 60_000;
    if (frames.length >= 3) limit = 0;
    quiet = frames.length === 3;
    const job = core.scheduler.idle.claim() ?? assert.fail("expected heartbeat");
    await reflect(ctx, core, "main", parent, "Asia/Shanghai", job, new AbortController().signal);
    assert.equal(core.scheduler.idle.status()?.exploration, expected, JSON.stringify(toolResults));
  }
  assert.match(frames[0], /quiet-app/);
  assert.match(frames[1], /motivation, a\.csv/);
  assert.match(frames[2], /verified b\.csv/);
  assert.match(frames[3], /next c\.csv/);
  assert.deepEqual(contacted, ["hello", "pending", "permitted"]);
  assert.match(toolResults[2], /上限/);
  assert.match(toolResults[3], /免打扰/);
  assert.deepEqual(topics, ["T-1/m-1", "T-1/m-2", "T-1/m-3", "T-3/m-5", "T-4/m-6"]);
  assert.equal(core.cardDetail("T-1")?.history.length, 3);
  assert.ok(core.cardDetail("T-1")?.exploration);
  assert.ok(!core.cardDetail("T-2")?.exploration);
  const worker = core.forum.bind("worker");
  const shared = core.forum.execute("worker", { op: "ls" }) as { topics: { topic: string }[] };
  assert.deepEqual(shared.topics.map(t => t.topic), ["T-2"]);
  worker();
  const memory = ctx.get("paCognition" as never) as { idleJournal(): Promise<string[]> } | undefined;
  assert.ok(memory);
  assert.deepEqual(await memory.idleJournal(), ["first note"]);
  const appended = JSON.stringify(parent.inbox.nextStep);
  assert.match(appended, /已送达.*hello/);
  assert.doesNotMatch(appended, /pending|quiet-app|shared text|restating/);
  assert.equal(parent.session.snapshotEvents().filter(e => e.type === "turn/start").length, 0);
});

test("Dream gets a retention-checked project index only with Main's grant, never private post bodies", async t => {
  const { ctx, parent } = await host(t);
  const core = createCore({ dbPath: ":memory:", agents: [{ id: "main", main: true, name: "主 PA" }],
    transport: { status: () => "idle", wake() {}, sendUser() {} } });
  t.after(() => core.close());
  ctx.provide("paCognition" as never, {
    prepare: () => undefined, inherit: () => () => {},
    mayRemember: async (texts: string[]) => !texts.some(s => s.includes("forgotten")),
  } as never);
  registerDiscussion(ctx, core, agent => agent === parent ? "main" : undefined);
  const { topic } = core.forum.explore("Visible", "private details") as {topic:string};
  core.forum.explore("forgotten", "hidden details");
  core.forum.execute("main", { op: "create", title: "shared", body: "team details" });
  const list = core.forum.execute("main", { op: "ls" }) as { topics: { visibility: string }[] };
  assert.equal(list.topics.filter(t => t.visibility === "project").length, 2);
  assert.throws(() => core.forum.execute("main", { op: "read", topic }, true), /仅供主 PA/);
  const seen: string[] = [], views: string[] = [];
  ctx.systemPrompt.section({ name: "cold-fork", order: 25, interpolate: false,
    text: ({ agent }) => agent === parent ? "parent assembly" : "wrong audience" });
  ctx.on("session/event", (session, event) => {
    if (session.id.startsWith("pa-dream-") && event.type === "tool/result")
      seen.push(event.data.message.content.flatMap(b => b.type === "text" ? [b.text] : []).join(""));
  });
  class Inspector extends LlmAdapter {
    async *stream(request: Parameters<LlmAdapter["stream"]>[0]): AsyncIterable<StreamChunk> {
      views.push(JSON.stringify(request.messages));
      if (views.length % 2 === 0) return yield* reply("done");
      yield { type: "block-start", index: 0, blockType: "tool-call" };
      yield { type: "block-end", index: 0, block: { type: "tool-call", id: ToolCallId("check"),
        name: "dream_topic", arguments: "{}" } };
      yield { type: "finish", reason: { kind: "tool-calls" } };
    }
  }
  ctx.llm.registerAdapter(["fake"], new Inspector());
  const run = () => ctx.paFork.run({
    parent, role: "dream", task: "fixture", execution: "restricted", allowTools: [],
    setup(scope, agent) { mountBrief(scope, core, "main", "2026-12-22", a => agent === a); },
  });
  await run();
  assert.match(views[0], /parent assembly/);
  assert.doesNotMatch(views[0], /wrong audience/);
  assert.deepEqual(JSON.parse(seen[0]).projects, [{ topic, title: "Visible" }]);
  assert.match(seen[0], /shared/);
  assert.doesNotMatch(seen[0], /forgotten|private details|hidden details/);
  parent.ctx.tools.restrict({ deny: ["discussion"] });
  await run();
  assert.doesNotMatch(seen[1], /projects|Visible|forgotten|private details|hidden details/);
  assert.match(seen[1], /shared/);
});

test("DSH model-switch compaction failure defers an uncommitted owner input before trying again", { timeout: 10000 }, async t => {
  const { ctx, parent, dataDir } = await host(t);
  const calls: string[] = [], deliveries: string[] = [], errors: string[] = [];
  const retries: { attempt: number; error: string; nextAt: number }[] = [];
  const watch = (row: unknown) => {
    const record = row as { action: string; attempt: number; error: string; nextAt: number };
    if (record.action === "owner.retry") retries.push(record);
  };
  const trace = channel("pa.trace");
  trace.subscribe(watch);
  t.after(() => { trace.unsubscribe(watch); });
  class Model extends LlmAdapter {
    async resolveModel(provider: string, id: string) {
      return { provider, id, name: id, context: { contextWindow: id === "small" ? 16384 : 262144 } };
    }
    async *stream(request: Parameters<LlmAdapter["stream"]>[0]): AsyncIterable<StreamChunk> {
      calls.push(JSON.stringify(request.messages));
      yield* reply(`response-${calls.length}`);
    }
  }
  ctx.llm.registerAdapter(["fake"], new Model());
  await ctx.plugin(TokenMeter).await();
  await ctx.plugin(Compaction, { headroomTokens: 65536, auto: true }).await();
  await ctx.plugin(DefaultModel, { provider: "fake", model: "scripted" }).await();
  await ctx.plugin(agentmsg, { dataDir, heartbeatMinutes: 0, limits: { userRetryMs: [1000] } }).await();
  await nextTick();
  ctx.paAgentmsg.setUserRecipient({ async deliver(d) { deliveries.push(d.text); return { delivered: true }; } });
  ctx.on("session/event", (session, event) => {
    if (session.id === parent.id && event.type === "turn/end" && event.data.reason.kind === "error")
      errors.push(event.data.reason.error.code);
  });
  const send = (text: string) => ctx.paAgentmsg.userMessage({ channel: "sim", conversation: "owner",
    id: text, text, at: new Date().toISOString(), attachments: [] });
  const until = async (ok: () => boolean) => {
    for (let i = 0; i < 200; i++) { if (ok()) return; await delay(20); }
    assert.fail(JSON.stringify({ calls: calls.length, deliveries, errors: errors.slice(0, 5), retries }));
  };
  await send("seed");
  await until(() => deliveries.length === 1 && parent.status === "idle");
  parent.model.select({ provider: "fake", model: "small" });
  await send("retry-this-input");
  await until(() => retries.length > 0 || errors.length > 1);
  await delay(150);
  assert.deepEqual(errors, ["MODEL_SWITCH_COMPACTION_FAILED"]);
  assert.equal(calls.length, 1);
  assert.deepEqual(deliveries, ["response-1"]);
  assert.equal(retries.length, 1);
  assert.equal(retries[0].attempt, 1);
  assert.equal(retries[0].error, errors[0]);
  assert.ok(retries[0].nextAt > Date.now());
  parent.model.select({ provider: "fake", model: "scripted" });
  await until(() => deliveries.length === 2 && parent.status === "idle");
  assert.deepEqual(deliveries, ["response-1", "response-2"]);
  assert.equal(calls.length, 2);
  const logged = parent.session.snapshotEvents().filter(e => e.type === "user/message" &&
    e.data.source.kind === "user" && JSON.stringify(e.data.content).includes("retry-this-input"));
  assert.equal(logged.length, 1);
});

test("the owner's stop ends the turn and its worker, stays quiet, and the next message carries the report", { timeout: 15000 }, async t => {
  const { ctx, parent, dataDir } = await host(t);
  const seen: string[] = [], deliveries: string[] = [], ended: string[] = [];
  let workerRunning = false, blockMain = false, mainBlocked = false;
  class Model extends LlmAdapter {
    async *stream(request: Parameters<LlmAdapter["stream"]>[0]): AsyncIterable<StreamChunk> {
      if (request.sessionId !== parent.id) {
        workerRunning = true;
        await delay(10000, undefined, { signal: request.signal });
        return yield* reply("worker finished");
      }
      seen.push(JSON.stringify(request.messages));
      if (seen.length === 1) return yield* delegate(1);
      if (blockMain) {
        mainBlocked = true;
        await delay(10000, undefined, { signal: request.signal });
      }
      yield* reply(`response-${seen.length}`);
    }
  }
  ctx.llm.registerAdapter(["fake"], new Model());
  await ctx.plugin(DefaultModel, { provider: "fake", model: "scripted" }).await();
  await ctx.plugin(agentmsg, { dataDir, heartbeatMinutes: 0 }).await();
  await nextTick();
  ctx.paAgentmsg.setUserRecipient({ async deliver(d) { deliveries.push(d.text); return { delivered: true }; } });
  ctx.on("subagent/end", info => { ended.push(info.stopReason); });
  const send = (text: string) => ctx.paAgentmsg.userMessage({ channel: "sim", conversation: "owner",
    id: text, text, at: new Date().toISOString(), attachments: [] });
  const until = async (ok: () => boolean) => {
    for (let i = 0; i < 250; i++) { if (ok()) return; await delay(20); }
    assert.fail(JSON.stringify({ calls: seen.length, deliveries, ended, workerRunning, mainBlocked }));
  };
  assert.deepEqual(await ctx.paMobileControl.stop(), { stopped: false, workers: 0, background: 0, settled: true });

  // She is idle, only the worker she sent out is still busy. Its background command is reported, not killed.
  await send("start");
  await until(() => workerRunning && seen.length === 2 && parent.status === "idle");
  const worker = ctx.agents.list().find(a => a.session.header.origin === "subagent")?.id;
  ctx.provide("jobs" as never, { list: (caller: string) => [
    { kind: "bash", status: "running", owner: worker }, { kind: "bash", status: "running" }, { kind: "bash", status: "completed", owner: worker },
  ].filter(job => !job.owner || job.owner === caller) } as never);
  assert.deepEqual(await ctx.paMobileControl.stop(), { stopped: true, workers: 1, background: 1, settled: true });
  await until(() => ended.length === 1);
  await delay(300);
  assert.deepEqual(ended, ["aborted"]);
  assert.equal(seen.length, 2, "the worker's report must not wake her");
  assert.equal(parent.status, "idle");

  // The next message brings the report along. Stopping her mid-turn keeps what she had not read.
  blockMain = true;
  await send("what happened");
  await until(() => mainBlocked);
  assert.match(seen[2], /was stopped before it finished/);
  assert.match(seen[2], /what happened/);
  await send("unread addition");
  const stopped = await ctx.paMobileControl.stop();
  assert.deepEqual([stopped.stopped, stopped.workers, stopped.settled], [true, 0, true]);
  await delay(300);
  assert.equal(seen.length, 3, "an unread message waits instead of restarting her");
  blockMain = false;
  await send("go on");
  await until(() => seen.length === 4 && parent.status === "idle");
  assert.match(seen[3], /unread addition/);
  assert.match(seen[3], /go on/);
  const reports = (view: string) => view.match(/"kind":"subagent-settled"/g)?.length;
  assert.deepEqual([reports(seen[2]), reports(seen[3])], [1, 1]);
});

test("a Watch check that meets an exhausted allowance waits without counting a failure or waking Main", { timeout: 10000 }, async t => {
  const { ctx, parent, dataDir } = await host(t);
  const calls: string[] = [];
  class Model extends LlmAdapter {
    async *stream(request: Parameters<LlmAdapter["stream"]>[0]): AsyncIterable<StreamChunk> {
      calls.push(request.sessionId ?? "");
      yield* [];
      throw new Error("Codex error: The usage limit has been reached");
    }
  }
  ctx.llm.registerAdapter(["fake"], new Model());
  await ctx.plugin(DefaultModel, { provider: "fake", model: "scripted" }).await();
  await ctx.plugin(agentmsg, { dataDir, heartbeatMinutes: 0 }).await();
  await nextTick();
  const at = Date.now();
  await ctx.paAgentmsg.publish({ id: "mail-1", source: "pa-sense:mail", kind: "sense.mail.received",
    occurredAt: new Date(at).toISOString(), summary: "虚构邮件", refs: ["mail:1"], trust: "external", asked: false });
  const db = new DatabaseSync(join(dataDir, "agentmsg.db"), { readOnly: true });
  t.after(() => db.close());
  const read = () => db.prepare("SELECT state,attempt,due FROM checks").get() as { state: string; attempt: number; due: number };
  for (let i = 0; i < 200 && !(calls.length && read().state === "pending"); i++) await delay(20);
  await delay(1500);
  assert.deepEqual([calls.length, parent.status], [1, "idle"]);
  assert.match(calls[0], /^pa-watch-/);
  const held = read();
  assert.deepEqual([held.state, held.attempt], ["pending", 0]);
  assert.ok(held.due - at >= 15 * 60_000);
  assert.equal(db.prepare("SELECT count(*) n FROM inbox").get()?.n, 0);
});
