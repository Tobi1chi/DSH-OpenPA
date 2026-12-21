import assert from "node:assert/strict";
import { mkdtempDisposableSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { Context } from "@deepseek-ai/cordis";
import { createUserMessage, LlmAdapter, ToolCallId, type StreamChunk } from "@deepseek-ai/dsh-llm";
import { SessionId } from "@deepseek-ai/dsh-session";
import { PaMemory } from "@pa-mem/core";
import { installCli } from "../src/cli.ts";
import { delivery } from "../src/contracts.ts";
import { installHost, installMemory } from "./host.ts";

test("contract changes persist on delivery and fork independently", () => {
  using dir = mkdtempDisposableSync(join(tmpdir(), "contracts-"));
  const path = join(dir.path, "main.json");
  const main = delivery(path);
  const old = { read: { entry: "memory_read", params: "{}", output: "{}", behavior: "" } };
  const next = { read: { ...old.read, entry: "pa mem read" } };
  assert.equal(main.notice(old), "");
  main.commit(old);
  const branch = delivery(undefined, main.snapshot());
  const notice = main.notice(next);
  assert.match(notice, /memory_read 改用 pa mem read.*pa mem read --help/);
  assert.equal(delivery(path).notice(next), notice);
  main.commit(next);
  assert.equal(delivery(path).notice(next), "");
  assert.equal(branch.notice(next), notice);
  branch.commit(next);
  assert.equal(branch.notice(next), "");
});

test("DSH Shell passes journal requests through pa and rejects retired feedback", async t => {
  const ctx = new Context();
  t.after(() => ctx.fiber.dispose());
  await installHost(ctx);
  for (const name of ["fs-local", "subprocess-local", "bash-local", "shell-env", "working-directory", "tool-bash"]) {
    const mod = await import("@deepseek-ai/dsh-" + name);
    await ctx.plugin(mod.default ?? mod).await();
  }
  await installShell(ctx);
  await installMemory(ctx, ":memory:");
  const results: string[] = [];
  ctx.on("session/event", (_, event) => {
    if (event.type === "tool/result") results.push(JSON.stringify(event.data.message.content));
  });
  const command = `pa journal write '{"content":"日记实验"}' --json && pa journal read --json; pa mem feedback --json; echo denied=$?`;
  class ShellModel extends LlmAdapter {
    async *stream(): AsyncIterable<StreamChunk> {
      if (results.length) return yield* reply();
      yield { type: "block-start", index: 0, blockType: "tool-call" };
      yield { type: "block-end", index: 0, block: { type: "tool-call", id: ToolCallId("run"), name: "shell",
        arguments: JSON.stringify({ description: "日记", command }) } };
      yield { type: "finish", reason: { kind: "tool-calls" } };
    }
  }
  ctx.llm.registerAdapter(["fake"], new ShellModel());
  const { agent } = await ctx.agents.create(main);
  agent.steer(message("写入日记"));
  await agent.whenIdle();
  assert.match(results.join(" "), /待夜间整理.*日记实验.*DENIED.*denied=3/s);
});

const main = { sessionId: SessionId("pa-main"), agentOptions: { provider: "fake", model: "scripted" } };
const message = (text: string) => createUserMessage({ source: { kind: "user" }, content: [{ type: "text", text }] });
function* reply(): Generator<StreamChunk> {
  yield { type: "block-start", index: 0, blockType: "text" };
  yield { type: "block-end", index: 0, block: { type: "text", text: "ok" } };
  yield { type: "finish", reason: { kind: "stop" } };
}
async function installShell(ctx: Context) {
  await ctx.plugin({ inject: ["tools", "agents", "llm"], apply(scope: Context) {
    installCli(scope, { toolMode: "cli", shellPath: "/bin/bash" });
  } }).await();
}

test("Main rolls forward, existing Voice stays pinned and new Voice inherits only current turns", async t => {
  const tmp = mkdtempDisposableSync(join(tmpdir(), "pa-cut-"));
  const dbPath = join(tmp.path, "memory.db");
  const mem = new PaMemory({ dbPath });
  const ctx = new Context();
  t.after(async () => { await ctx.fiber.dispose(); mem.close(); tmp.remove(); });
  await installHost(ctx);
  await installShell(ctx);
  await installMemory(ctx, dbPath);
  const views: string[] = [];
  let tone = "BEFORE";
  ctx.systemPrompt.section({ name: "tone", order: 123, interpolate: false, text: () => tone });
  class Model extends LlmAdapter {
    async *stream(request: Parameters<LlmAdapter["stream"]>[0]): AsyncIterable<StreamChunk> {
      views.push(JSON.stringify(request.messages));
      yield* reply();
    }
  }
  ctx.llm.registerAdapter(["fake"], new Model());
  const { agent: parent } = await ctx.agents.create(main);
  const send = async (text: string) => { parent.steer(message(text)); await parent.whenIdle(); };
  await send("OLD1");
  const end = parent.session.snapshotEvents().at(-1);
  assert.ok(end);
  assert.equal(end.type, "turn/end");
  const old = await ctx.paFork.create({ parent, role: "voice" });
  tone = "AFTER";
  await send("NEW2");
  const date = "2026-01-01";
  mem.commitToolDream({ date, added: [], changed: [], invalidated: [], questions: [], reflection: "SNAPSHOT" },
    [], new Date(), date, "{}", "UTC", [], undefined, { boundary: end.seq + 1, endTime: end.time, journalEnd: 0 });
  await send("NEW3");
  await old.run({ task: "old branch" });
  const next = await ctx.paFork.create({ parent, role: "voice" });
  await next.run({ task: "new branch" });
  assert.deepEqual(views.map(v => v.match(/OLD1|NEW2|NEW3/g)), [
    ["OLD1"], ["OLD1", "NEW2"], ["NEW2", "NEW3"], ["OLD1"], ["NEW2", "NEW3"],
  ]);
  assert.deepEqual(views.map(v => v.match(/SNAPSHOT/g)?.length ?? 0), [0, 0, 1, 0, 1]);
  const first = JSON.parse(views[0]);
  assert.deepEqual(JSON.parse(views[1]).slice(0, first.length), first);
  assert.match(views[1], /BEFORE.*NEW2.*AFTER/);
  assert.deepEqual(views.map(v => v.match(/Permissions: \w+/g)), [
    ["Permissions: main"], ["Permissions: main"], ["Permissions: main"], ["Permissions: main", "Permissions: voice"], ["Permissions: main", "Permissions: voice"],
  ]);
  assert.ok(ctx.tools.get("memory_deep_search", parent));
  assert.equal(ctx.tools.get("memory_deep_search", next.agent), ctx.tools.get("memory_deep_search", parent));
  assert.doesNotMatch(JSON.stringify(next.agent.session.snapshotEvents()), /OLD1/);
  const nested = await ctx.paFork.create({ parent: next.agent });
  assert.equal(ctx.paFork.info(nested.agent)?.rootId, parent.session.id);
  assert.equal(nested.agent.session.header.cwd, next.agent.session.header.cwd);
  await Promise.all([next.dispose(), next.dispose(), old.dispose()]);
  await assert.rejects(next.run({ task: "closed" }), { name: "AbortError" });
  assert.ok(nested.signal.aborted);
});
