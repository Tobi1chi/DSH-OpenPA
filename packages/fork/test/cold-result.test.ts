import assert from "node:assert/strict";
import { mkdtempDisposableSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { Context } from "@deepseek-ai/cordis";
import DefaultModel from "@deepseek-ai/dsh-agent-default-model";
import { createUserMessage, LlmAdapter, type StreamChunk } from "@deepseek-ai/dsh-llm";
import { SessionId } from "@deepseek-ai/dsh-session";
import * as persistence from "@deepseek-ai/dsh-session-persistence-jsonl";
import * as agentmsg from "@pa-agentmsg/dsh";
import { PaMemory } from "@pa-mem/core";
import { installCli } from "../../shell/src/cli.ts";
import { installHost, installMemory } from "../../shell/test/host.ts";

async function fixture(t: TestContext) {
  const tmp = mkdtempDisposableSync(join(tmpdir(), "pa-cold-result-"));
  const db = join(tmp.path, "mem.db");
  const mem = new PaMemory({ dbPath: db });
  const views: string[] = [];
  const sessionId = SessionId("pa-main");
  t.mock.method(globalThis, "fetch", async () => { throw Error("offline test"); });
  let ctx: Context | undefined;
  t.after(async () => { await ctx?.fiber.dispose(); mem.close(); tmp.remove(); });
  class Model extends LlmAdapter {
    async *stream(request: Parameters<LlmAdapter["stream"]>[0]): AsyncIterable<StreamChunk> {
      views.push(JSON.stringify(request.messages));
      yield { type: "block-start", index: 0, blockType: "text" };
      yield { type: "block-end", index: 0, block: { type: "text", text: "收到。" } };
      yield { type: "finish", reason: { kind: "stop" } };
    }
  }
  async function boot() {
    // The bus owns Main's handle, including disposal and JSONL resume.
    await ctx?.fiber.dispose();
    const host = new Context();
    ctx = host;
    await host.plugin(persistence, { root: join(tmp.path, "sessions") }).await();
    await installHost(host);
    await host.plugin({ inject: ["tools", "agents", "llm"], apply(scope: Context) {
      installCli(scope, { shellPath: "/bin/bash" });
    } }).await();
    await installMemory(host, db);
    host.llm.registerAdapter(["fake"], new Model());
    await host.plugin(DefaultModel, { provider: "fake", model: "one" }).await();
    await host.plugin(agentmsg, { dataDir: join(tmp.path, "bus"), heartbeatMinutes: 0 }).await();
    for (let i = 0; i < 200 && !host.agents.get(sessionId); i++) await delay(10);
    const parent = host.agents.get(sessionId) ?? assert.fail("missing Main");
    return {
      bus: host.paAgentmsg, parent,
      append: (id: string, text: string, role: "heartbeat" | "voice" = "heartbeat") =>
        host.paAgentmsg.appendContext({ role, id, text }),
      async send(text: string) {
        parent.steer(createUserMessage({ source: { kind: "user" }, content: [{ type: "text", text }] }));
        await parent.whenIdle();
        return views.at(-1) ?? assert.fail("missing Main request");
      },
      async fork(history: "full" | "snapshot" = "full") {
        const branch = await host.paFork.create({ parent, role: "dream", history, execution: "restricted",
          allowTools: [], model: { provider: "fake", model: "two" } });
        try {
          const result = await branch.run({ task: "核对交接。" });
          assert.equal(result.reason?.kind, "completed");
          return { cut: branch.cut, view: views.at(-1) ?? assert.fail("missing Fork request") };
        } finally { await branch.dispose(); }
      },
    };
  }
  return { boot, mem, views };
}

test("a cold passive receipt survives normal host shutdown, materializes once and never revives unrelated input", async t => {
  const { boot, views } = await fixture(t);
  let host = await boot();
  const id = await host.append("first", "第一条交接");
  host.parent.inject(createUserMessage({ source: { kind: "user" }, content: [{ type: "text", text: "普通待处理输入" }] }));
  await host.append("second", "第二条交接", "voice");
  assert.equal(views.length, 0);
  host = await boot();
  assert.ok(host.parent.session.snapshotEvents().some(e =>
    e.type === "agent/inbox/spliced" && e.data.outcome === "canceled"), "DSH clears the pending inbox on a normal shutdown");
  assert.equal(views.length, 0);
  assert.doesNotMatch((await host.fork("snapshot")).view, /第一条交接|第二条交接|普通待处理输入/);
  const full = await host.fork();
  assert.match(full.view, /第一条交接.*第二条交接/);
  assert.doesNotMatch(full.view, /普通待处理输入/);
  assert.equal(await host.append("first", "重复内容"), id);
  assert.equal(host.parent.session.snapshotEvents().filter(e => e.type === "turn/start").length, 0);
  host = await boot();
  const first = await host.send("第一条本人消息");
  assert.match(first, /第一条交接.*第二条交接.*第一条本人消息/);
  assert.doesNotMatch(first, /普通待处理输入|重复内容/);
  assert.equal(await host.append("first", "重复内容"), id);
  host = await boot();
  const again = await host.send("第二条本人消息");
  assert.equal(again.match(/第一条交接/g)?.length, 1);
  assert.equal(again.match(/第二条交接/g)?.length, 1);
  const surface = host.parent.session.surface;
  assert.equal(host.parent.session.eventAt(surface.nodes[0])?.type, "system/message");
  assert.equal(host.parent.session.snapshotEvents().filter(e => e.type === "user/message" && e.data.id === id).length, 1);
});

test("a denied cold result leaves no receipt, and a resumed result precedes live claims exactly once", async t => {
  const { boot } = await fixture(t);
  let host = await boot();
  await assert.rejects(host.bus.appendContext({
    role: "heartbeat", id: "later", text: "拒绝记录",
    beforeCommit() { throw new DOMException("not authorized", "AbortError"); },
  }), { name: "AbortError" });
  await host.append("earlier", "重启前已交接");
  host = await boot();
  const id = await host.append("later", "重启后已交接");
  const duplicate = await host.append("later", "重复记录");
  assert.equal(duplicate, id);
  const first = await host.send("真实问题");
  assert.match(first, /重启前已交接.*重启后已交接.*真实问题/);
  assert.doesNotMatch(first, /拒绝记录|重复记录/);
  assert.equal(first.match(/已交接/g)?.length, 2);
});

for (const restart of [false, true]) {
  test("cold Dream cuts only its own input and leaves concurrent receipts available, restart=" + restart, async t => {
    const { boot, mem } = await fixture(t);
    let host = await boot();
    const id = await host.append("old", "旧日交接");
    const failed = await host.fork();
    assert.match(failed.view, /旧日交接/);
    const retry = await host.fork();
    assert.match(retry.view, /旧日交接/);
    assert.ok(retry.cut.boundary > 0);
    await host.append("new", "并发交接");
    const date = "2026-12-22";
    mem.commitToolDream({ date, added: [], changed: [], invalidated: [], questions: [] }, [], new Date(), date, "{}", "UTC",
      [], undefined, { ...retry.cut, journalEnd: 0 });
    if (restart) host = await boot();
    assert.equal(await host.append("old", "不应重投"), id);
    const post = await host.fork();
    assert.match(post.view, /并发交接/);
    assert.doesNotMatch(post.view, /旧日交接|不应重投/);
    const main = await host.send("第一次用户发言");
    assert.match(main, /并发交接.*第一次用户发言/);
    assert.equal(main.match(/并发交接/g)?.length, 1);
    assert.doesNotMatch(main, /旧日交接|不应重投/);
  });
}
