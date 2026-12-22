import assert from "node:assert/strict";
import { test } from "node:test";
import { Context } from "@deepseek-ai/cordis";
import { LlmAdapter, type StreamChunk } from "@deepseek-ai/dsh-llm";
import { SessionId } from "@deepseek-ai/dsh-session";
import { ownerMessage } from "../../../modules/pa-agentmsg/packages/dsh/src/host.ts";
import { labelSpeaker } from "../../shell/src/presentation.ts";
import { installHost } from "../../shell/test/host.ts";
import { project } from "../src/project.ts";

test("sanitized history preserves a voice relay marker through nested forks without carrying routing identity", async t => {
  const ctx = new Context();
  t.after(() => ctx.fiber.dispose());
  await installHost(ctx);
  class Reply extends LlmAdapter {
    async *stream(): AsyncIterable<StreamChunk> {
      yield { type: "block-start", index: 0, blockType: "text" };
      yield { type: "block-end", index: 0, block: { type: "text", text: "收到。" } };
      yield { type: "finish", reason: { kind: "stop" } };
    }
  }
  ctx.llm.registerAdapter(["fake"], new Reply());
  const { agent } = await ctx.agents.create({ sessionId: SessionId("pa-main"), agentOptions: { provider: "fake", model: "one" } });
  const route = { channel: "voice", conversation: "private-call-route" };
  const delegated = ownerMessage("核对明天班次。", { ...route, id: "pa-voice:private-request:1" });
  const direct = ownerMessage("我自己说的是下周。", { ...route, id: "private-voice-note" });
  const label = (m: typeof delegated) => {
    const first = labelSpeaker(m).content[0];
    return first.type === "text" ? first.text : "";
  };
  for (const m of [delegated, direct]) {
    agent.steer(m);
    await agent.whenIdle();
  }
  assert.deepEqual([delegated, direct].map(label), ["【通话委派·转述】\n", "【用户】\n"]);
  const check = (events: ReturnType<typeof project>) => {
    const users = events.flatMap(e => e.type === "user/message" && e.data.source.kind === "user" ? [e.data] : []);
    assert.deepEqual(users.map(label), [label(delegated), label(direct)]);
    assert.deepEqual(users.map(m => m.source), [{ kind: "user", delegatedVoice: true }, { kind: "user" }]);
    assert.deepEqual(users.map(m => m.content), [delegated.content, direct.content]);
    assert.doesNotMatch(JSON.stringify(events), /private-call-route|private-request|private-voice-note/);
  };
  check(project(agent, 0, "full", 4, undefined, { provider: "fake", model: "two" }));
  check(project(agent, 0, "recent", 2));
  assert.deepEqual(project(agent, 0, "snapshot", 2), []);
  const child = await ctx.paFork.create({ parent: agent, history: "recent", recent: 2 });
  try { check(project(child.agent, 0, "recent", 2)); }
  finally { await child.dispose(); }
  assert.ok(JSON.stringify(agent.session.snapshotEvents()).includes("private-call-route"));
});
