import assert from "node:assert/strict";
import { mkdtempDisposableSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { Context } from "@deepseek-ai/cordis";
import { createUserMessage, LlmAdapter, ToolCallId, type StreamChunk } from "@deepseek-ai/dsh-llm";
import { SessionId } from "@deepseek-ai/dsh-session";
import { defineTool } from "@deepseek-ai/dsh-tools";
import { PaMemory } from "@pa-mem/core";
import * as memoryPlugin from "@pa-mem/dsh";
import { installCli } from "../src/cli.ts";
import { dreamDriver } from "../src/dream.ts";
import { installHost, installMemory } from "./host.ts";

test("pa heartbeat help limits the fork to status and next suggestions while Main can schedule", { timeout: 15000 }, async t => {
  const ctx = new Context();
  t.after(async () => { await ctx.fiber.dispose(); });
  await installHost(ctx);
  for (const name of ["fs-local", "subprocess-local", "bash-local", "shell-env", "working-directory", "tool-bash"]) {
    const mod = await import("@deepseek-ai/dsh-" + name);
    await ctx.plugin(mod.default ?? mod).await();
  }
  await ctx.plugin({ inject: ["tools", "agents", "llm"], apply(scope: Context) {
    installCli(scope, { toolMode: "cli", shellPath: "/bin/bash" });
  } }).await();
  const actions: object[] = [];
  ctx.tools.register(defineTool({
    name: "watch", description: "时钟", parameters: { edit: { type: "string" }, at: { type: "string" } },
    output: { schema: { type: "string" }, render: (_, value: string) => [{ type:"text", text:value }] },
    execute: async args => { actions.push(args); return "clock-readback"; },
  }));
  const seen = new Map<string, string>();
  class Script extends LlmAdapter {
    async *stream(request: Parameters<LlmAdapter["stream"]>[0]): AsyncIterable<StreamChunk> {
      const id = String(request.sessionId);
      if (!seen.has(id)) {
        seen.set(id, "");
        const command = "pa heartbeat --help; pa heartbeat status; pa heartbeat next --after 4h";
        yield { type: "block-start", index: 0, blockType: "tool-call" };
        yield { type: "block-end", index: 0, block: { type: "tool-call", id: ToolCallId("clock-"+seen.size),
          name: "shell", arguments: JSON.stringify({ description: "核查心跳入口", command }) } };
        yield {type:"finish",reason:{kind:"tool-calls"}};
        return;
      }
      const receipt = request.messages.findLast(m=>m.role==="tool");
      seen.set(id, JSON.stringify(receipt) ?? "");
      yield { type: "block-start", index: 0, blockType: "text" };
      yield { type: "block-end", index: 0, block: { type: "text", text: "完成" } };
      yield { type: "finish", reason: { kind: "stop" } };
    }
  }
  ctx.llm.registerAdapter(["fake"], new Script());
  const { agent } = await ctx.agents.create({ sessionId: SessionId("pa-main"),
    agentOptions: {provider:"fake",model:"scripted"} });
  agent.steer(createUserMessage({ source:{ kind:"user" },content:[{type:"text",text:"检查时钟"}] }));
  await agent.whenIdle();
  await ctx.paFork.run({parent:agent,role:"heartbeat",task:"空闲",maxSteps:3});
  const [main,branch] = [...seen.values()];
  assert.match(main,/next --after/);
  assert.match(branch,/next 字段/);
  assert.doesNotMatch(branch,/next --after|pause \| resume/);
  assert.deepEqual(actions,[{edit:"idle-main"},{edit:"idle-main",at:"+4h"},{edit:"idle-main"}]);
});

for (const toolMode of ["legacy", "cli"]) {
  test("only new confirmed owner deliveries from an inherited heartbeat join dialogue: " + toolMode, { timeout: 15000 }, async t => {
    const tmp = mkdtempDisposableSync(join(tmpdir(), "pa-heartbeat-words-"));
    const dbPath = join(tmp.path, "mem.db"), dir = join(tmp.path, "daylog");
    const mem = new PaMemory({ dbPath });
    const ctx = new Context();
    t.after(async () => { await ctx.fiber.dispose(); mem.close(); tmp.remove(); });
    t.mock.method(globalThis, "fetch", async () => { throw Error("offline fixture"); });
    await installHost(ctx);
    if (toolMode === "cli") {
      for (const name of ["fs-local", "subprocess-local", "bash-local", "shell-env", "working-directory", "tool-bash"]) {
        const mod = await import("@deepseek-ai/dsh-" + name);
        await ctx.plugin(mod.default ?? mod).await();
      }
    }
    await ctx.plugin({ inject: ["tools", "agents", "llm"], apply(scope: Context) {
      installCli(scope, { toolMode, shellPath: "/bin/bash" });
    } }).await();
    await installMemory(ctx, dbPath, dir);
    const sends = [
      { text: "发给另一个人", to: "other" }, { text: "等待网络" }, { text: "网络异常" }, { text: "分享一个新发现。" },
    ];
    const receipts = ["已送达", "排队中", "发送结果不明", "已显示在网页"];
    let mainSteps = 0, calls = 0, journaled = false;
    ctx.tools.register(defineTool({
      name: "im_send", description: "返回模拟回执", parameters: { text: { type: "string", required: true }, to: { type: "string" } },
      output: { schema: { type: "string" }, render: (_, value: string) => [{type:"text", text:value}] },
      execute: async () => receipts[calls++],
    }));
    class Script extends LlmAdapter {
      async *stream(request: Parameters<LlmAdapter["stream"]>[0]): AsyncIterable<StreamChunk> {
        if (request.sessionId === "pa-main") mainSteps++;
        else if (!journaled) {
          journaled = true;
          const note = { content: "想继续观察车窗上的水珠。", refs: ["scene:window"] };
          const cli = toolMode === "cli";
          yield { type: "block-start", index: 0, blockType: "tool-call" };
          yield { type: "block-end", index: 0, block: { type: "tool-call", id: ToolCallId("journal"),
            name: cli ? "shell" : "journal_write", arguments: JSON.stringify(cli ?
              { description: "写日记", command: "pa journal write '" + JSON.stringify(note) + "'" } : note) } };
          yield { type: "finish", reason: { kind: "tool-calls" } };
          return;
        } else if (calls < sends.length) {
          const send = sends[calls], cli = toolMode === "cli";
          yield { type: "block-start", index: 0, blockType: "tool-call" };
          yield { type: "block-end", index: 0, block: { type: "tool-call", id: ToolCallId("send" + calls),
            name: cli ? "shell" : "im_send", arguments: JSON.stringify(cli ?
              { description: "模拟", command: "pa im send '" + JSON.stringify(send) + "'" } : send) } };
          yield { type: "finish", reason: { kind: "tool-calls" } };
          return;
        }
        yield { type: "block-start", index: 0, blockType: "text" };
        yield { type: "block-end", index: 0, block: { type: "text", text: request.sessionId === "pa-main" ? "主会话" : "分支内部草稿" } };
        yield { type: "finish", reason: { kind: "stop" } };
      }
    }
    ctx.llm.registerAdapter(["fake"], new Script());
    const { agent } = await ctx.agents.create({ sessionId: SessionId("pa-main"), agentOptions: { provider: "fake", model: "scripted" } });
    agent.steer(createUserMessage({ source: {kind:"user"}, content:[{type:"text", text:"主会话里的一句普通话"}] }));
    await agent.whenIdle();
    const result = await ctx.paFork.run({ parent: agent, role: "heartbeat", runId: "fixture-run", task: "分支内部线索", maxSteps: 8 });
    assert.equal(result.reason?.kind, "completed");
    assert.equal(calls, sends.length);
    assert.equal(mainSteps, 1);
    const journal = await mem.journalRead(process.env.TZ || "Asia/Shanghai", undefined, true);
    assert.deepEqual(journal.entries?.map(e => e.refs), [["scene:window", "heartbeat:fixture-run"]]);
    const records = await mem.query(["ls", "L0"], new AbortController().signal);
    const entries = (records.data as { items: { source: string; excerpt: string }[] }).items.map(x => [x.source, x.excerpt]);
    assert.deepEqual(entries,
      [["delivered", "分享一个新发现。"], ["pa-main", "主会话里的一句普通话"]]);
    const log = readdirSync(dir).filter(f => f.endsWith(".jsonl")).map(f => readFileSync(join(dir, f), "utf8")).join("\n");
    assert.doesNotMatch(log, /分支内部|分享一个新发现|等待网络|网络异常|另一个人|车窗上的水珠/);
    t.diagnostic(JSON.stringify({ fixture: "heartbeat", toolMode, mainSteps, calls, entries, journalRefs: journal.entries?.map(e => e.refs) }));
  });
}

for (const variant of ["legacy", "cli", "cli-no-sandbox"]) {
  test("Recall and Dream retain authorized reads without inheriting Main delivery or shell: " + variant, { timeout: 15000 }, async t => {
    const toolMode = variant === "legacy" ? "legacy" : "cli";
    const tmp = mkdtempDisposableSync(join(tmpdir(), "pa-dream-boundaries-"));
    const dbPath = join(tmp.path, "mem.db");
    const mem = new PaMemory({ dbPath });
    const ctx = new Context();
    t.after(async () => { await ctx.fiber.dispose(); mem.close(); tmp.remove(); });
    t.mock.method(globalThis, "fetch", async () => { throw Error("offline fixture"); });
    const ref = mem.layers.observe({ source: "fixture", author: "user", trust: "user", event: "one",
      at: new Date(Date.now() - 60000).toISOString(), text: "纸风车在右边第二格。" });
    assert.ok(ref);
    await installHost(ctx);
    await ctx.plugin({ inject: ["tools", "agents", "llm"], apply(scope: Context) {
      // An executable that fails the sandbox probe exercises the restricted
      // fallback even on a development host with working user namespaces.
      installCli(scope, { toolMode, shellPath: variant === "cli-no-sandbox" ? "/bin/false" : "/bin/bash" });
    } }).await();
    if (variant === "cli-no-sandbox") assert.equal(ctx.paCli.restricted, false);
    const sandbox = toolMode === "cli" && ctx.paCli.restricted;
    await ctx.plugin(memoryPlugin, {
      dbPath, dayLogDir: join(tmp.path, "daylog"), dayLog: { keepDays: 0, maxMB: 0 },
      autoRecall: true, parallelRecall: false, guide: false, persona: false,
      mainSessionId: "pa-main", recallKinds: ["user"], limit: 5, maxStaticEntities: 400,
    }).await();
    ctx.tools.register(defineTool({
      name: "im_send", description: "模拟通道", parameters: {},
      output: { schema: { type: "string" }, render: () => [] },
      execute: async () => assert.fail("passive branch reached owner delivery"),
    }));
    const steps = { recall: 0, dream: 0 };
    const branches = new Map<string, { access: string[]; execution: string; surface: string[] }>();
    const results: string[] = [];
    const mainInputs: string[] = [];
    let mainDeclarations: string[] = [];
    ctx.on("session/event", (_session, e) => {
      if (e.type === "tool/result") results.push(JSON.stringify(e.data.message.content));
    });
    const read = ["memory_deep_search", { argv: ["ls", "L0", "--dialogue", "--limit", "5"] }, "pa mem ls L0 --dialogue --limit 5"] as const;
    const dreamCalls = [
      ["journal_read", { cycle: true }, "pa journal read '{\"cycle\":true}'"],
      read,
      ["dream_note", { reflection: "记得纸风车。" }, "pa dream note '{\"reflection\":\"记得纸风车。\"}'"],
      ["dream_finish", {}, "pa dream finish"],
    ] as const;
    class Script extends LlmAdapter {
      async *stream(request: Parameters<LlmAdapter["stream"]>[0]): AsyncIterable<StreamChunk> {
        const id = request.sessionId ?? assert.fail("missing session");
        const agent = ctx.agents.get(SessionId(id)) ?? assert.fail("missing agent");
        const info = ctx.paFork.info(agent);
        const role = info?.role;
        if (info && (role === "recall" || role === "dream")) {
          assert.equal(!!ctx.tools.get("shell", agent), sandbox);
          if (!branches.has(role)) branches.set(role, {
            execution: info.execution,
            access: ["im_send", "journal_write", "bash", "memory_deep_search"].filter(name => ctx.tools.get(name, agent)),
            surface: request.tools?.map(t => t.name) ?? [],
          });
          const step = steps[role]++;
          const tool = (role === "recall" ? [read] : dreamCalls)[step];
          if (tool) {
            // CLI Main still advertises shell when its child cannot use it.
            // Exercise the declared branch entry for every hidden operation.
            const bound = !sandbox && (toolMode === "cli" || tool[0].startsWith("dream_"));
            const name = sandbox ? "shell" : bound ? "pa_branch" : tool[0];
            assert.ok(request.tools?.some(t => t.name === name), name);
            if (bound) assert.ok(!request.tools?.some(t => t.name === tool[0]));
            yield { type: "block-start", index: 0, blockType: "tool-call" };
            yield { type: "block-end", index: 0, block: { type: "tool-call", id: ToolCallId(role + step),
              name,
              arguments: JSON.stringify(sandbox ? { description: "核对记忆", command: tool[2] }
                : bound ? { tool:tool[0], json:JSON.stringify(tool[1]) } : tool[1]) } };
            yield { type: "finish", reason: { kind: "tool-calls" } };
            return;
          }
        } else {
          mainInputs.push(JSON.stringify(request.messages));
          mainDeclarations = request.tools?.map(t => t.name) ?? [];
        }
        yield { type: "block-start", index: 0, blockType: "text" };
        yield { type: "block-end", index: 0, block: { type: "text", text: role === "recall" ? JSON.stringify({ refs: [ref] }) : "收到" } };
        yield { type: "finish", reason: { kind: "stop" } };
      }
    }
    ctx.llm.registerAdapter(["fake"], new Script());
    const { agent } = await ctx.agents.create({ sessionId: SessionId("pa-main"), agentOptions: { provider: "fake", model: "scripted" } });
    assert.ok(ctx.tools.get("im_send", agent));
    agent.steer(createUserMessage({ source: { kind: "user" }, content: [{ type: "text", text: "我的纸风车在哪？" }] }));
    await agent.whenIdle();
    const result = await ctx.paMemoryDream.run("2026-12-03", dreamDriver(ctx, {
      model: "fake/scripted", extraTools: ["journal_read"], tokenBudget: 0, maxSteps: 9,
    }, new AbortController().signal));
    t.diagnostic(JSON.stringify(Object.fromEntries(branches)));
    assert.deepEqual([...branches.keys()], ["recall", "dream"]);
    for (const branch of branches.values()) {
      assert.deepEqual(branch.access, ["memory_deep_search"]);
      assert.equal(branch.execution, sandbox ? "sandbox" : "restricted");
      assert.ok(mainDeclarations.includes("im_send"));
      assert.deepEqual(branch.surface, mainDeclarations);
      assert.ok(branch.surface.includes("pa_branch"));
      assert.ok(branch.surface.includes(toolMode === "cli" ? "shell" : "memory_deep_search"));
    }
    assert.equal(result.status, "done", results.join("\n"));
    assert.equal(steps.dream, dreamCalls.length);
    assert.match(mainInputs[0], /纸风车在右边第二格/);
    assert.match(results[2], /纸风车在右边第二格/);
    assert.equal(mem.layers.cycle().batch, "2026-12-03");
    assert.ok(ctx.tools.get("im_send", agent));
  });
}
