import assert from "node:assert/strict";
import { mkdtempDisposableSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { setImmediate as flush, setTimeout as delay } from "node:timers/promises";
import { Context } from "@deepseek-ai/cordis";
import { createUserMessage, LlmAdapter, ToolCallId, type StreamChunk } from "@deepseek-ai/dsh-llm";
import { SessionId } from "@deepseek-ai/dsh-session";
import * as bus from "@pa-agentmsg/dsh";
import { PaMemory } from "@pa-mem/core";
import { installHost, installMemory } from "./host.ts";

async function until(ready: () => boolean) {
  const end = Date.now() + 4000;
  while (!ready()) {
    if (Date.now() > end) assert.fail("Voice handoff timeout");
    await delay(10);
  }
}

for (const first of ["speech", "tool"]) {
  test("hangup plays one goodbye when the first block is " + first, { timeout: 15_000 }, async t => {
    const tmp = mkdtempDisposableSync(join(tmpdir(), "pa-one-goodbye-"));
    const ctx = new Context();
    t.after(async () => { await ctx.fiber.dispose(); tmp.remove(); });
    await installHost(ctx);
    const model = { provider: "fake", model: "scripted" };
    ctx.provide("agentDefaultModel" as never, { currentSelection: () => model });
    let steps = 0;
    const goodbye = "下车小心，回见！";
    class Voice extends LlmAdapter {
      async *stream(request: Parameters<LlmAdapter["stream"]>[0]): AsyncIterable<StreamChunk> {
        const view = JSON.stringify(request.messages);
        const summary = view.includes("【通话已结束】");
        if (!summary) steps++;
        if (summary || first === "speech" || steps > 1) {
          const text = summary ? '{"summary":"通话结束。"}' : steps > 1 && first === "speech" ? "内部挂断状态" : goodbye;
          yield { type: "block-start", index: 0, blockType: "text" };
          yield { type: "text-delta", index: 0, text };
          yield { type: "block-end", index: 0, block: { type: "text", text } };
        }
        if (!summary && steps === 1) {
          const topic = /话题 (T-\d+)/.exec(view)?.[1];
          assert.ok(topic);
          const index = first === "speech" ? 1 : 0;
          yield { type: "block-start", index, blockType: "tool-call" };
          yield { type: "block-end", index, block: { type: "tool-call", id: ToolCallId("hang"),
            name: "send", arguments: JSON.stringify({ topic, to: "voice:hang_up", body: "{}" }) } };
          yield { type: "finish", reason: { kind: "tool-calls" } };
        } else yield { type: "finish", reason: { kind: "stop" } };
      }
    }
    ctx.llm.registerAdapter(["fake"], new Voice());
    await ctx.agents.create({ sessionId: SessionId("pa-main"), agentOptions: model });
    await ctx.plugin(bus, { dataDir: join(tmp.path, "bus"), heartbeatMinutes: 0, limits: { mergeWindowMs: 0 } }).await();
    await flush();
    const call = await ctx.paAgentmsg.openVoice({ id: "one-goodbye", operations: [],
      async execute() { return assert.fail("unexpected operation"); },
      background() { assert.fail("summary leaked into playback"); },
    });
    let played = "";
    const result = await call.reply("挂了啊，拜拜。", text => { played += text; }, new AbortController().signal);
    assert.equal(result?.hangUp, true);
    assert.equal(played, goodbye);
    assert.equal(steps, first === "speech" ? 1 : 2);
    await call.end([{ role: "user", text: "挂了啊，拜拜。" }, { role: "assistant", text: played }]);
  });
}

test("Voice delegates a short task in-call, then silently adds one attributed handoff from playback-confirmed turns", { timeout: 15000 }, async t => {
  const tmp = mkdtempDisposableSync(join(tmpdir(), "pa-voice-fork-"));
  const dbPath = join(tmp.path, "mem.db");
  const ctx = new Context();
  const mem = new PaMemory({ dbPath });
  t.after(async () => { await ctx.fiber.dispose(); mem.close(); tmp.remove(); });
  t.mock.method(globalThis, "fetch", async () => { throw Error("offline fixture"); });
  await installHost(ctx);
  await installMemory(ctx, dbPath, join(tmp.path, "daylog"));
  const model = { provider: "fake", model: "scripted" };
  ctx.provide("agentDefaultModel" as never, { currentSelection: () => model });
  const mainInputs: string[] = [], voiceInputs: string[] = [];
  const heard = "那趟慢车我还没决定要不要坐。";
  const draft = "未完成播放的私人草稿。";
  let summary = "慢车行程仍待确定。";
  const delegated = "核对午后班次";
  let topic: string | undefined;
  class Script extends LlmAdapter {
    async *stream(request: Parameters<LlmAdapter["stream"]>[0]): AsyncIterable<StreamChunk> {
      const main = request.sessionId === "pa-main";
      const view = JSON.stringify(request.messages);
      if (main) mainInputs.push(view);
      else voiceInputs.push(view);
      if (!main && voiceInputs.length === 1) {
        topic = /话题 (T-\d+)/.exec(view)?.[1];
        yield { type: "block-start", index: 0, blockType: "tool-call" };
        yield { type: "block-end", index: 0, block: { type: "tool-call", id: ToolCallId("delegation"), name: "send",
          arguments: JSON.stringify({ topic, to: "main", urgent: true, body: delegated }) } };
        yield { type: "finish", reason: { kind: "tool-calls" } };
        return;
      }
      const text = main ? "收到" : voiceInputs.length === 2 ? draft : JSON.stringify({ summary });
      yield { type: "block-start", index: 0, blockType: "text" };
      yield { type: "block-end", index: 0, block: { type: "text", text } };
      yield { type: "finish", reason: { kind: "stop" } };
    }
  }
  ctx.llm.registerAdapter(["fake"], new Script());
  const { agent } = await ctx.agents.create({ sessionId: SessionId("pa-main"), agentOptions: model });
  await ctx.plugin(bus, { dataDir: join(tmp.path, "bus"), heartbeatMinutes: 0, limits: { mergeWindowMs: 0 } }).await();
  await flush();
  const send = async (text: string) => {
    agent.steer(createUserMessage({ source: { kind: "user" }, content: [{ type: "text", text }] }));
    await agent.whenIdle();
  };
  await send("出门前说两句。");
  const call = await ctx.paAgentmsg.openVoice({ id: "fixture-call", operations: [], hotwords: ["慢车"],
    async execute() { return assert.fail("unexpected call operation"); },
    background() { assert.fail("summary leaked into speech"); },
  });
  await call.reply(heard, () => {}, new AbortController().signal);
  assert.ok(topic);
  assert.match(voiceInputs[0], /用户来电/);
  assert.match(voiceInputs[0], /慢车/);
  await until(() => mainInputs.length === 2 && agent.status === "idle");
  const afterDelegation = mainInputs.length;
  assert.ok(mainInputs[1].includes(delegated));
  assert.doesNotMatch(mainInputs[1], /还没决定要不要坐|未完成播放|识音参考词/);
  await Promise.all([call.end([{ role: "user", text: heard }]), call.end([])]);
  await until(() => agent.session.snapshotEvents().some(e => e.type === "user/message" && e.data.source.kind === "pa-fork-result"));
  assert.equal(mainInputs.length, 2);
  const afterHangup = mainInputs.length;
  assert.equal(voiceInputs.length, 3);
  const task = voiceInputs[2].slice(voiceInputs[2].lastIndexOf("【通话已结束】"));
  assert.ok(task.includes(heard));
  assert.ok(!task.includes(draft));
  await send("我回来了。");
  assert.equal(mainInputs.length, 3);
  assert.equal(mainInputs[2].split(summary).length - 1, 1);
  assert.doesNotMatch(mainInputs[2], /还没决定要不要坐|未完成播放|识音参考词/);
  const recorded = await mem.query(["ls", "L0", "--source", "voice"], new AbortController().signal);
  const rows = (recorded.data as { items: { ref: string; excerpt: string; trust: string }[] }).items;
  assert.equal(rows.length, 1);
  assert.equal(rows[0].excerpt, summary);
  assert.equal(rows[0].trust, "system");
  assert.equal(mem.layers.evidenceAt(rows[0].ref, summary, "system")?.independent, false);

  summary = "原定下午出行。" + "🚆".repeat(350) + "中间的长讨论" + "⛵".repeat(300) + "后来改期，尚未订票。";
  const long = await ctx.paAgentmsg.openVoice({ id: "length-fixture", operations: [],
    async execute() { return assert.fail("unexpected call operation"); }, background() { assert.fail("speech after hangup"); },
  });
  await long.end([{ role: "user", text: "车票先放一放。" }]);
  const handoff = () => agent.session.snapshotEvents().flatMap(e =>
    e.type === "user/message" && e.data.source.kind === "pa-fork-result" && e.data.source.runId.includes("length-fixture")
      ? e.data.content.flatMap(b => b.type === "text" ? [b.text] : []) : []);
  await until(() => handoff().length === 1);
  const [header, body] = handoff()[0].split("】");
  const id = /通话摘要节选 (T-\d+)/.exec(header)?.[1];
  assert.ok(id);
  assert.equal([...body].length, 500);
  assert.match(body, /^原定下午出行。.* … .*后来改期，尚未订票。$/u);
  assert.doesNotMatch(body, /中间的长讨论|[\ud800-\udfff]/u);
  assert.equal(ctx.paAgentmsg.cardDetail(id)?.known, summary);
  assert.equal(mainInputs.length, 3);
  t.diagnostic(JSON.stringify({ fixture: "voice", afterDelegation, afterHangup, afterNextUserTurn: mainInputs.length,
    trust: rows[0].trust, topic: id, summaryChars: [...summary].length, handoffChars: [...body].length }));
});
