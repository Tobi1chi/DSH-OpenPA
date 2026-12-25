import assert from "node:assert/strict";
import { mkdtempDisposableSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { Context } from "@deepseek-ai/cordis";
import { createUserMessage, LlmAdapter, type StreamChunk } from "@deepseek-ai/dsh-llm";
import { SessionId } from "@deepseek-ai/dsh-session";
import * as persistence from "@deepseek-ai/dsh-session-persistence-jsonl";
import { formatRecallBlock, PaMemory } from "@pa-mem/core";
import * as memory from "@pa-mem/dsh";
import { installHost } from "./host.ts";
import { installCli } from "../src/cli.ts";

test("Main reuses only the latest visible evidence across turns, restart, rollback, body change and Dream", async t => {
  const tmp = mkdtempDisposableSync(join(tmpdir(), "pa-recall-surface-"));
  const dbPath = join(tmp.path, "mem.db");
  const mem = new PaMemory({ dbPath });
  const sessionId = SessionId("pa-main");
  const views: string[] = [];
  t.mock.method(globalThis, "fetch", async () => { throw Error("offline fixture"); });
  for (const [id, text] of [["windmill", "纸风车在左格。"], ["bell", "门铃在过道。"]])
    mem.addFact({ id, text, provenance: { trust: "user", source: "owner" } });
  const [windmill, bell] = mem.recalledFacts(["L1/windmill", "L1/bell"], 2);
  class Reply extends LlmAdapter {
    async *stream(request: Parameters<LlmAdapter["stream"]>[0]): AsyncIterable<StreamChunk> {
      if (request.sessionId === sessionId) views.push(JSON.stringify(request.messages));
      yield { type: "block-start", index: 0, blockType: "text" };
      yield { type: "block-end", index: 0, block: { type: "text", text: "收到。" } };
      yield { type: "finish", reason: { kind: "stop" } };
    }
  }
  async function open(resume = false) {
    const ctx = new Context();
    await ctx.plugin(persistence, { root: join(tmp.path, "sessions") }).await();
    await installHost(ctx);
    await ctx.plugin({ inject: ["tools", "agents", "llm"], apply(scope: Context) {
      installCli(scope, { shellPath: "/bin/bash" });
    } }).await();
    await ctx.plugin(memory, { dbPath, autoRecall: true, parallelRecall: true, persona: false, guide: false,
      mainSessionId: sessionId, limit: 5, recallKinds: ["user"], maxStaticEntities: 400,
      dayLog: { keepDays: 0, maxMB: 0 } }).await();
    ctx.llm.registerAdapter(["fake"], new Reply());
    const agentOptions = { provider: "fake", model: "one" };
    const { agent } = resume
      ? await ctx.agents.resume({ resumeSessionId: sessionId, agentOptions })
      : await ctx.agents.create({ sessionId, agentOptions });
    const s = agent.session;
    const injected = () => s.snapshotEvents().filter(e => e.type === "user/message" && String(e.data.source.kind) === "plugin:pa-memory");
    return {
      ctx, agent, s, injected,
      async send(text: string) {
        const before = injected().length;
        agent.steer(createUserMessage({ source: { kind: "user" }, content: [{ type: "text", text }] }));
        await agent.whenIdle();
        return injected().length - before;
      },
    };
  }
  let host = await open();
  t.after(async () => { await host.ctx.fiber.dispose(); mem.close(); tmp.remove(); });
  assert.equal(await host.send("纸风车"), 1);
  const original = host.injected()[0];
  assert.equal(await host.send("纸风车"), 0);
  const lateId = await host.ctx.paFork.appendResult(host.agent, "recall", "late", "【回查】\n" + formatRecallBlock([bell]));
  assert.equal(await host.send("门铃"), 0);
  const voice = await host.ctx.paFork.create({ parent: host.agent, role: "voice", model: { provider: "fake", model: "two" } });
  try {
    const task = createUserMessage({ source: { kind: "user" }, content: [{ type: "text", text: "门铃" }] });
    const result = await voice.run({ task });
    assert.equal(result.reason?.kind, "completed");
    const log = voice.agent.session.snapshotEvents();
    const seed = log.slice(0, voice.agent.session.inheritedEventCount);
    assert.match(JSON.stringify(seed), /L1\/bell/);
    const injected = log.slice(seed.length).filter(e =>
      e.type === "user/message" && String(e.data.source.kind) === "plugin:pa-memory");
    assert.equal(injected.length, 0, "a mixed-model voice fork already has the trusted late recall in its seed");
    const receipts = seed.flatMap(e => e.type === "user/message" && e.data.id === lateId ? [e.data.source] : []);
    assert.deepEqual(receipts, [{ kind: "pa-fork-result", role: "recall" }]);
  } finally { await voice.dispose(); }
  await host.ctx.sessions.flush(host.s);
  await host.ctx.fiber.dispose();
  host = await open(true);
  assert.equal(await host.send("纸风车"), 0);
  assert.equal(await host.send("门铃"), 0);
  const late = host.s.snapshotEvents().find(e => e.type === "user/message" && e.data.id === lateId) ?? assert.fail("missing late recall");
  const replacement = createUserMessage({ source: { kind: "pa-fork-task" }, content: [{ type: "text", text: "较早的上下文已压缩。" }] });
  host.s.append("user/message", replacement, {
    surfaceOp: { op: "replace", startSeq: late.seq, endSeq: late.seq }, sourceEventSeqs: [late.seq],
  });
  assert.equal(await host.send("门铃"), 1, "the hidden entry is eligible again");
  await host.ctx.paFork.appendResult(host.agent, "recall", "changed", formatRecallBlock([{ ...windmill, text: "先前在右格。" }]));
  assert.equal(await host.send("纸风车"), 1, "a new body at the same ref is new evidence");
  assert.equal(await host.send("纸风车"), 0);
  assert.deepEqual(host.s.eventAt(original.seq), original, "already committed evidence is immutable");
  const end = host.s.snapshotEvents().at(-1) ?? assert.fail("missing end");
  const date = "2026-12-22";
  mem.commitToolDream({ date, added: [], changed: [], invalidated: [], questions: [] }, [], new Date(), date, "{}", "UTC",
    [], undefined, { boundary: end.seq + 1, endTime: end.time, journalEnd: 0 });
  const unmask = host.agent.ctx.tools.restrict({ deny: ["memory_deep_search"] });
  assert.equal(await host.send("纸风车"), 0);
  unmask();
  assert.equal(await host.send("纸风车"), 1, "a new cycle has a new visible history");
  assert.equal(views.at(-1)?.split("[L1/windmill]").length, 2);
  assert.doesNotMatch(views.at(-1) ?? "", /先前在右格|过道/);
  assert.equal(await host.send("纸风车"), 0);
  t.diagnostic(JSON.stringify({ fixture: "recall-surface", steps: views.length, injected: host.injected().length }));
});
