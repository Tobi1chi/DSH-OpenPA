import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempDisposableSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { Context } from "@deepseek-ai/cordis";
import { createUserMessage, LlmAdapter, type StreamChunk } from "@deepseek-ai/dsh-llm";
import { SessionId } from "@deepseek-ai/dsh-session";
import * as shell from "../src/plugin.ts";
import { installHost } from "./host.ts";

const root = resolve(import.meta.dirname, "../../..");

for (const [saved, config] of [["unset", {}], ["cli", { toolMode: "cli" }], ["legacy", { toolMode: "legacy" }]] as const) {
  test("Main runs on the CLI and keeps its other settings, saved toolMode=" + saved, async t => {
    const tmp = mkdtempDisposableSync(join(tmpdir(), "pa-tool-mode-"));
    const previous = process.env.PA_DATA_DIR;
    process.env.PA_DATA_DIR = tmp.path;
    const ctx = new Context();
    t.after(async () => {
      await ctx.fiber.dispose();
      if (previous === undefined) delete process.env.PA_DATA_DIR;
      else process.env.PA_DATA_DIR = previous;
      tmp.remove();
    });
    const warnings: string[] = [];
    await installHost(ctx);
    const probe = ctx.extend({});
    Object.defineProperty(probe, "logger", { value: { info() {}, error() {}, warn: (text: string) => warnings.push(text) } });
    shell.apply(probe, shell.Config({ ...config, digestAt: "07:15", shellPath: "/bin/bash" }) as shell.Config);
    const tools: string[][] = [];
    ctx.llm.registerAdapter(["fake"], new class extends LlmAdapter {
      async *stream(request: Parameters<LlmAdapter["stream"]>[0]): AsyncIterable<StreamChunk> {
        tools.push(request.tools?.map(tool => tool.name) ?? []);
        yield { type: "block-start", index: 0, blockType: "text" };
        yield { type: "block-end", index: 0, block: { type: "text", text: "收到" } };
        yield { type: "finish", reason: { kind: "stop" } };
      }
    }());
    const { agent } = await ctx.agents.create({ sessionId: SessionId("pa-main"), agentOptions: { provider: "fake", model: "one" } });
    agent.steer(createUserMessage({ source: { kind: "user" }, content: [{ type: "text", text: "在吗" }] }));
    await agent.whenIdle();
    assert.equal(tools.length, 1);
    assert.ok(tools[0].includes("shell"));
    assert.ok(!tools[0].includes("bash"));
    assert.equal(warnings.filter(text => text.includes("legacy")).length, saved === "legacy" ? 1 : 0);
    assert.match(ctx.paJobs.nextDigestAt?.() ?? "", /T07:15:00/);
  });
}

test("start and restart refuse retired hosts before touching runtime data", () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), "pa-tool-mode-start-"));
  const windows = join(tmp.path, "windows.mjs"), envFile = join(tmp.path, ".env"), run = join(tmp.path, "run");
  writeFileSync(windows, 'Object.defineProperty(process, "platform", { value: "win32" });');
  writeFileSync(envFile, "PA_TOOL_MODE=legacy\n");
  for (const command of ["start", "restart"]) {
    for (const [args, file, expected] of [
      [["--import", windows], join(tmp.path, "none"), /WSL/],
      [[], envFile, /PA_TOOL_MODE/],
    ] as const) {
      const result = spawnSync(process.execPath, [...args, join(root, "bin/pa.mjs"), command], {
        encoding: "utf8", timeout: 15000, env: { PATH: process.env.PATH, HOME: tmp.path, PA_RUN: run, PA_ENV: file },
      });
      assert.equal(result.status, 1, result.stdout + result.stderr);
      assert.match(result.stderr, expected);
      assert.doesNotMatch(result.stdout, /已停|没在运行/);
      assert.ok(!existsSync(run));
    }
  }
});

test("doctor points at a retired mode left in the user layer", () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), "pa-tool-mode-doctor-"));
  const profile = join(tmp.path, "home/profiles/pa");
  mkdirSync(profile, { recursive: true });
  for (const [mode, clean] of [
    ["cli", true],
    [`!!js "process.env.PA_TOOL_MODE || (process.platform === 'win32' ? 'legacy' : 'cli')"`, true],
    ["legacy", false],
    ["!!js process.env.PA_TOOL_MODE || 'legacy'", false],
  ] as const) {
    writeFileSync(join(profile, "cordis.patch.yml"), "- id: pa-shell\n  config:\n    toolMode: " + mode + "\n");
    const result = spawnSync(process.execPath, [join(root, "bin/pa.mjs"), "doctor"], {
      encoding: "utf8", timeout: 15000, env: { PATH: process.env.PATH, HOME: tmp.path, PA_RUN: tmp.path, PA_ENV: join(tmp.path, "none") },
    });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, clean ? /好 {2}工具入口/ : /缺 {2}工具入口 CLI。.*toolMode/, mode);
  }
});
