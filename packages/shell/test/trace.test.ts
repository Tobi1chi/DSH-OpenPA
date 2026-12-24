import assert from "node:assert/strict";
import {
	appendFileSync,
	mkdirSync,
	mkdtempDisposableSync,
	readFileSync,
	readdirSync,
	statSync,
	utimesSync,
	writeFileSync,
} from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { zstdCompressSync } from "node:zlib";
import { Context } from "@deepseek-ai/cordis";
import { getOrCreateAnonymousUserId } from "@deepseek-ai/dsh-anonymous-user-id";
import { createUserMessage, ReasoningEffortId, type StreamChunk } from "@deepseek-ai/dsh-llm";
import { DeepSeekAdapter, resolveAdapterOptions } from "@deepseek-ai/dsh-llm-deepseek";
import { SessionId } from "@deepseek-ai/dsh-session";
import * as persistence from "@deepseek-ai/dsh-session-persistence-jsonl";
import { PaMemory } from "@pa-mem/core";
import { inspectTrace, record, timeline } from "../../fork/src/trace.ts";
import { providerSend } from "../../fork/src/prefix.ts";
import { redactBody, redactText } from "../../fork/src/redact.ts";
import { installCli } from "../src/cli.ts";
import { observeStream } from "../src/observe.ts";
import { installHost } from "./host.ts";

type Row = Record<string, unknown>;
const sentinel = "synthetic_opaque_credential";
function setup(t: TestContext, mode = "redacted") {
	const temp = mkdtempDisposableSync(join(tmpdir(), "pa-transport-"));
	const env: Record<string, string> = {
		PA_LOG_LEVEL: "debug",
		PA_DATA_DIR: temp.path,
		PA_TRACE_CONTENT: mode,
		PA_TRACE_SESSION: "",
		PA_TRACE_REASONING: "off",
		PA_TRACE_TEST_KEY: sentinel,
	};
	const original = Object.entries(env).map(([k]) => [k, process.env[k]] as const);
	Object.assign(process.env, env);
	const teardown: Array<() => unknown> = [];
	const cleanup = (fn: () => unknown) => teardown.push(fn);
	t.after(async () => {
		try {
			// DSH persists the last session events on disposal.
			for (const release of teardown.reverse()) await release();
		} finally {
			for (const [key, value] of original) {
				if (value === undefined) delete process.env[key];
				else process.env[key] = value;
			}
			temp.remove();
		}
	});
	const dir = join(temp.path, "developer-traces");
	const path = (day = "initial") => join(dir, "cycle-" + day + ".jsonl");
	const read = (day?: string) => readFileSync(path(day), "utf8");
	const rows = (day?: string): Row[] =>
		read(day)
			.trim()
			.split("\n")
			.map((line) => JSON.parse(line));
	return { data: temp.path, path, read, rows, dir, cleanup };
}

async function endpoint(t: TestContext) {
	const received: string[] = [];
	const server = createServer(async (req, res) => {
		let data = "";
		req.setEncoding("utf8");
		for await (const part of req) data += part;
		received.push(data);
		const events = [
			{ type: "message_start", message: { usage: { input_tokens: 9, cache_read_input_tokens: 23 } } },
			{ type: "content_block_start", index: 0, content_block: { type: "text", text: "好" } },
			{ type: "content_block_stop", index: 0 },
			{ type: "message_delta", delta: { stop_reason: "end_turn" }, usage: { output_tokens: 1 } },
			{ type: "message_stop" },
		];
		res.setHeader("Content-Type", "text/event-stream");
		res.end(events.map((e) => "data: " + JSON.stringify(e) + "\n\n").join(""));
	});
	await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
	t.after(() => {
		server.close();
		server.closeAllConnections();
	});
	const address = server.address();
	assert.ok(address && typeof address === "object");
	return { received, baseURL: "http://127.0.0.1:" + address.port };
}

async function printed(data: string, ...args: string[]) {
	const lines: string[] = [];
	const original = console.log;
	console.log = (line) => lines.push(line);
	try {
		await inspectTrace(data, args);
	} finally {
		console.log = original;
	}
	return lines.map((line) => JSON.parse(line) as Row);
}
async function drain(stream: AsyncIterable<StreamChunk>) {
	const chunks: StreamChunk[] = [];
	for await (const chunk of stream) chunks.push(chunk);
	return chunks;
}

async function localHost(
	fixture: ReturnType<typeof setup>,
	baseURL: string,
	{ data = fixture.data, spawn = false } = {},
) {
	process.env.PA_DATA_DIR = data;
	const ctx = new Context();
	fixture.cleanup(() => ctx.fiber.dispose());
	if (spawn) await ctx.plugin(persistence, { root: join(data, "sessions") }).await();
	await installHost(ctx);
	if (spawn) {
		for (const name of ["fs-local", "working-directory", "subagent", "subagent-spawn-in-process"]) {
			const mod = await import("@deepseek-ai/dsh-" + name);
			await ctx.plugin(mod.default ?? mod).await();
		}
	}
	await ctx
		.plugin({
			inject: ["tools", "agents", "llm"],
			apply(scope: Context) {
				installCli(scope, { shellPath: "/bin/bash" });
			},
		})
		.await();
	const adapter = new DeepSeekAdapter({
		options: () => resolveAdapterOptions({ baseURL, reasoningEffort: "high" }),
		resolveAuth: async () => ({ headers: { authorization: "Bearer never-copy-headers" } }),
		resolveUserId: () => getOrCreateAnonymousUserId({ env: { DSH_HOME: data } }),
		prepareExtensions: async ({ sessionId }) => ({
			fields: { fixture_extension: sessionId },
			accept: async () => {},
		}),
	});
	ctx.llm.registerAdapter(["local"], adapter);
	return ctx;
}

test("DeepSeekAdapter logs actual post-extension JSON, concurrent forks and DSH usage", async (t) => {
	const fixture = setup(t);
	const { received, baseURL } = await endpoint(t);
	const ctx = await localHost(fixture, baseURL);
	const agentOptions = { provider: "local", model: "deepseek-flash", reasoningEffort: ReasoningEffortId("high") };
	const { agent: parent } = await ctx.agents.create({ sessionId: SessionId("pa-main"), agentOptions });
	const question = createUserMessage({
		source: { kind: "user" },
		content: [{ type: "text", text: "这是一条合成消息" }],
	});
	parent.steer(question);
	await parent.whenIdle();
	await Promise.all(
		(["heartbeat", "dream"] as const).map((role) =>
			ctx.paFork.run({ role, parent, runId: "run-" + role, task: "分支 " + role }),
		),
	);
	const receipt = await ctx.paFork.appendResult(parent, "heartbeat", "run-heartbeat", "静默交接");
	await parent.whenIdle();
	assert.equal(received.length, 3);
	await drain(ctx.llm.stream({ ...agentOptions, sessionId: SessionId("aux"), messages: [question] }));
	const rows = fixture.rows();
	const appended = rows.find((row) => row.sourceKind === "pa-fork-result");
	assert.equal(appended?.sessionId, "pa-main");
	assert.equal(appended?.sourceRole, "heartbeat");
	assert.equal(appended?.runId, "run-heartbeat");
	assert.equal(appended?.messageId, receipt);
	assert.equal(appended?.traceId, rows.find((r) => r.action === "fork" && r.role === "heartbeat")?.traceId);
	const bodies = rows.filter((row) => row.action === "provider.request");
	assert.equal(received.length, 4);
	assert.equal(bodies.length, 4);
	assert.deepEqual(bodies.map((row) => row.role).sort(), ["auxiliary", "dream", "heartbeat", "main"]);
	for (const row of bodies) {
		const original = received.find((text) => JSON.parse(text).fixture_extension === row.sessionId);
		assert.ok(original);
		assert.deepEqual(row.body, JSON.parse(original));
		assert.equal(row.bytes, Buffer.byteLength(original));
		assert.equal(row.status, "redacted");
		assert.equal(JSON.parse(original).output_config.effort, "high");
		assert.equal(row.wireEffort, "high");
		assert.equal(row.wireModel, JSON.parse(original).model);
		assert.equal(row.sentItems, JSON.parse(original).messages.length);
		assert.equal(row.transport, "messages");
		const request = rows.find((r) => r.spanId === row.parentSpanId);
		assert.equal(request?.action, "request");
		assert.equal(request?.sessionId, row.sessionId);
		const usage = rows.find((r) => r.action === "usage" && r.parentSpanId === row.parentSpanId);
		assert.equal(usage?.cacheReadTokens, 23);
		assert.equal(usage?.inputTokens, 9);
		assert.equal(usage?.outputTokens, 1);
		assert.equal(usage?.cacheWriteTokens, null);
		assert.equal(usage?.totalTokens, 33);
		if (row.role === "dream" || row.role === "heartbeat") {
			assert.equal(row.parentSessionId, "pa-main");
			const edge = rows.find((r) => r.action === "fork" && r.sessionId === row.sessionId);
			assert.equal(edge?.role, row.role);
			assert.equal(edge?.parentSessionId, "pa-main");
			assert.equal(typeof edge?.boundary, "number");
		}
	}
	assert.doesNotMatch(fixture.read(), /never-copy-headers/);
	const list = await printed(fixture.data, "list");
	assert.ok(list.every((row) => !("body" in row)));
	const prefix = await printed(fixture.data, "prefix", "pa-main");
	assert.equal(prefix.length, 1);
	assert.equal(prefix[0].cacheReadTokens, 23);
	assert.equal(prefix[0].cacheWriteTokens, null);
	assert.ok(!("body" in prefix[0]));
	const chosen = await printed(fixture.data, "show", String(bodies[0].parentSpanId));
	assert.deepEqual(chosen.find((row) => row.action === "provider.request")?.body, bodies[0].body);
});

test("parallel Cordis hosts with identical session IDs isolate request contents", async (t) => {
	const fixture = setup(t);
	const { baseURL } = await endpoint(t);
	const other = join(fixture.data, "second");
	const first = await localHost(fixture, baseURL);
	const second = await localHost(fixture, baseURL, { data: other });
	const send = (ctx: Context, text: string) =>
		drain(
			ctx.llm.stream({
				provider: "local",
				model: "deepseek-flash",
				sessionId: SessionId("shared-session-id"),
				messages: [createUserMessage({ source: { kind: "user" }, content: [{ type: "text", text }] })],
			}),
		);
	await Promise.all([send(first, "one-only"), send(second, "two-only")]);
	const secondTrace = readFileSync(join(other, "developer-traces", "cycle-initial.jsonl"), "utf8");
	assert.match(fixture.read(), /one-only/);
	assert.doesNotMatch(fixture.read(), /two-only/);
	assert.match(secondTrace, /two-only/);
	assert.doesNotMatch(secondTrace, /one-only/);
	assert.equal(fixture.rows().filter((row) => row.action === "request").length, 1);
});

test(
	"DSH spawn pairs child lifecycle and parent settlement without a Main call",
	{ timeout: 10000 },
	async (t) => {
		const fixture = setup(t);
		const { baseURL } = await endpoint(t);
		const ctx = await localHost(fixture, baseURL, { spawn: true });
		const { agent: main } = await ctx.agents.create({
			sessionId: SessionId("pa-main"),
			agentOptions: { provider: "local", model: "deepseek-flash" },
		});
		const branch = await ctx.paFork.create({ parent: main, role: "heartbeat" });
		try {
			const worker = await ctx.subagents.startActivation({
				parent: branch.agent,
				provider: "spawn",
				label: "Synthetic worker",
				prompt: [{ type: "text", text: "Synthetic task" }],
				delivery: "parent",
				signal: AbortSignal.timeout(5000),
			});
			assert.equal((await worker.result).stopReason, "completed");
			await branch.agent.whenIdle();
			const rows = fixture.rows();
			const start = rows.find((r) => r.action === "subagent/start");
			const end = rows.find((r) => r.action === "subagent/end");
			assert.equal(start?.sessionId, worker.childId);
			assert.equal(start?.parentSessionId, branch.agent.id);
			assert.equal(start?.provider, "spawn");
			assert.equal(start?.local, true);
			assert.ok(start?.runId);
			assert.equal(end?.runId, start.runId);
			assert.equal(end?.status, "completed");
			const settled = rows.find((r) => r.sourceKind === "subagent-settled");
			assert.equal(settled?.senderSessionId, worker.childId);
			assert.equal(settled?.sessionId, branch.agent.id);
			const requests = rows.filter((r) => r.action === "provider.request");
			assert.equal(requests.find((r) => r.sessionId === worker.childId)?.parentSessionId, branch.agent.id);
			assert.ok(requests.some((r) => r.sessionId === branch.agent.id));
			assert.ok(requests.every((r) => r.sessionId !== main.id));
		} finally {
			await branch.dispose();
		}
	},
);

test("traces rotate only on committed Dream, surviving failed attempts, old pinned branches and restart", (t) => {
	const fixture = setup(t);
	const memoryPath = join(fixture.data, "memory.db");
	let mem = new PaMemory({ dbPath: memoryPath });
	let close = record(fixture.data, () => mem.layers.cycle().batch);
	fixture.cleanup(() => {
		close?.();
		mem.close();
	});
	const publish = (action: string) => timeline.publish({ action, sessionId: "pa-main", cycleId: "2025-01-01" });
	publish("day.start");
	const start = fixture.read();
	const date = "2026-01-17";
	const commit = (revocation: number) => {
		mem.commitToolDream(
			{ date, added: [], changed: [], invalidated: [], questions: [] },
			[],
			new Date(),
			date,
			"checkpoint",
			"UTC",
			[],
			{ ...mem.layers.versions(), revocation },
		);
	};
	assert.throws(() => commit(-1), /整理期间记忆已变化/);
	assert.equal(mem.getDreamCheckpoint(), undefined);
	publish("dream.failed");
	assert.ok(fixture.read().startsWith(start));
	const before = fixture.read();
	close?.();
	mem.close();
	utimesSync(fixture.path(), 0, 0);
	mem = new PaMemory({ dbPath: memoryPath });
	close = record(fixture.data, () => mem.layers.cycle().batch);
	publish("dream.retry");
	assert.ok(fixture.read().startsWith(before));
	assert.deepEqual(readdirSync(fixture.dir), ["cycle-initial.jsonl"]);
	assert.equal(statSync(fixture.path()).mode & 0o777, 0o600);
	const dayOne = fixture.read();
	commit(mem.layers.versions().revocation);
	assert.equal(mem.getDreamCheckpoint(), "checkpoint");
	publish("old.branch");
	assert.equal(fixture.rows(date)[0].cycleId, "2025-01-01");
	assert.equal(fixture.rows(date)[0].logCycle, date);
	assert.equal(fixture.read(), dayOne);
	close?.();
	const accepted = fixture.read(date);
	publish("after.dispose");
	assert.equal(fixture.read(date), accepted);
	close = record(fixture.data);
	publish("startup");
	assert.ok(fixture.read(date).startsWith(accepted));
	assert.deepEqual(
		fixture.rows(date).map((row) => row.action),
		["old.branch", "startup"],
	);
});

function observed(session: string, stream: () => AsyncIterable<StreamChunk>) {
	return observeStream(
		undefined,
		{
			sessionId: SessionId(session),
			provider: "loopback",
			model: "test",
			messages: [],
		},
		stream,
		{ role: "coding", parentSessionId: "pa-main" },
	);
}

test("prefixed tool output keeps surrounding text and token counts while scrubbing nested credentials", () => {
	const metrics = { inputTokens: 28, cacheReadTokens: 0, outputTokens: 7, totalTokens: 35 };
	const scrub = redactText();
	for (const key of [
		"accessToken", "refreshToken", "sessionToken", "authToken", "apiToken", "idToken",
		"access_token", "x-auth-token", "apiKey", "client_secret", "authorization", "cookie", "signature",
	]) {
		let raw = JSON.stringify({ [key]: "synthetic-private", ...metrics, end: "keep" });
		let expected = JSON.stringify({ [key]: "[redacted]", ...metrics, end: "keep" });
		for (let depth = 0; depth < 3; depth++) {
			const text = "[stdout]\n" + raw + "\n[exit code: 0]";
			const safe = "[stdout]\n" + expected + "\n[exit code: 0]";
			assert.equal(scrub(text), safe);
			assert.equal(scrub(safe), safe);
			assert.deepEqual(redactBody({ text: "stdout: " + raw }), { text: "stdout: " + expected });
			raw = JSON.stringify({ output: raw, next: 1 });
			expected = JSON.stringify({ output: expected, next: 1 });
		}
	}
	assert.equal(scrub("sessionToken=synthetic-private, count=7"), "sessionToken=[redacted], count=7");
	assert.equal(scrub('stdout: {"authorization":"Bearer synthetic-private","totalTokens":35}'),
		'stdout: {"authorization":"[redacted]","totalTokens":35}');
	assert.equal(scrub("password=two words\nok"), "password=[redacted]\nok");
	assert.equal(scrub("stdout: input_tokens=22, totalTokens=25"), "stdout: input_tokens=22, totalTokens=25");
});

test("redaction covers submitted secrets, replay and attachments, never publishes the body", async (t) => {
	const fixture = setup(t);
	const { received, baseURL } = await endpoint(t);
	const close = record(fixture.data);
	const published: unknown[] = [];
	const inspect = (event: unknown) => published.push(event);
	timeline.subscribe(inspect);
	fixture.cleanup(() => {
		timeline.unsubscribe(inspect);
		close?.();
	});
	const payload = JSON.stringify({
		model: "test",
		max_tokens: 42,
		thinking: { type: "enabled" },
		output_config: { effort: "high" },
		messages: [
			{
				role: "user",
				content: [
					{ type: "text", text: "keep-marker " + sentinel },
					{ type: "text", text: "https://private.test?q=unwanted-url" },
					{ type: "image", source: { type: "base64", data: "unwanted-photo" } },
				],
			},
			{
				role: "assistant",
				content: [
					{ type: "thinking", thinking: "unwanted-replay", signature: "unwanted-signature" },
					{ type: "tool_use", input: { access_token: "unwanted-token", secret: "unwanted-key" } },
					{ type: "tool_result", content: '{"password":"unwanted-password"}' },
					{ type: "tool_result", content: 'stdout: {"accessToken":"unwanted-output","summary":"keep-after-token"}' },
					{
						type: "tool_result",
						content: [
							{
								type: "text",
								text: JSON.stringify({
									arguments: JSON.stringify({ signature: "unwanted-nested", headers: { key: "unwanted-subkey" } }),
									summary: "public-summary",
								}),
							},
						],
					},
				],
			},
		],
	});
	async function* send(): AsyncIterable<StreamChunk> {
		for (const body of ["{unwanted-broken", payload]) {
			const reply = await fetch(baseURL + "/v1/chat/completions?q=unwanted-path", {
				method: "POST",
				body,
				headers: { "x-api-key": "unwanted-header" },
			});
			await reply.text();
		}
		yield { type: "usage", usage: { inputTokens: 3, outputTokens: 1, cacheReadTokens: 0 } };
		yield { type: "finish", reason: { kind: "stop" } };
	}
	await drain(observed("coding", send));
	assert.deepEqual(received, ["{unwanted-broken", payload]);
	assert.doesNotMatch(fixture.read(), /unwanted|synthetic_opaque/);
	assert.doesNotMatch(JSON.stringify(published), /keep-marker|unwanted|synthetic_opaque/);
	assert.match(fixture.read(), /keep-marker/);
	assert.match(fixture.read(), /public-summary/);
	assert.match(fixture.read(), /keep-after-token/);
	assert.match(fixture.read(), /"max_tokens":42,"thinking":\{"type":"enabled"\}/);
	const rows = fixture.rows();
	const attempts = rows.filter((r) => r.action === "provider.request");
	assert.equal(attempts.length, 2);
	assert.equal(attempts[0].status, "unavailable");
	assert.ok(!("body" in attempts[0]));
	assert.equal(attempts[1].status, "redacted");
	assert.equal(attempts[1].parentSpanId, attempts[0].parentSpanId);
	assert.equal(attempts[1].parentSessionId, "pa-main");
	assert.equal(rows.at(-1)?.wireAttempts, 2);
	assert.equal(rows.at(-1)?.usageReported, true);
	const [prefix] = await printed(fixture.data, "prefix");
	assert.equal(prefix.attempt, 2);
	assert.equal(prefix.cacheReadTokens, 0);
	assert.equal(prefix.totalTokens, null);
	assert.equal(prefix.cacheWriteTokens, null);
	const shown = await printed(fixture.data, "show", String(prefix.parentSpanId));
	assert.deepEqual(shown.find((row) => row.attempt === 2)?.body, attempts[1].body);
});

test("metadata mode honors the session filter, ignores unrelated traffic and releases hooks", async (t) => {
	const fixture = setup(t, "off");
	process.env.PA_TRACE_SESSION = "selected";
	const close = record(fixture.data);
	fixture.cleanup(() => close?.());
	const { baseURL } = await endpoint(t);
	const post = async (path: string) =>
		(await fetch(baseURL + path, { method: "POST", body: '{"text":"private-fixture"}' })).text();
	async function* send(): AsyncIterable<StreamChunk> {
		await post("/files?path=/messages");
		await post("/responses");
		yield { type: "finish", reason: { kind: "stop" } };
	}
	await Promise.all([drain(observed("selected", send)), drain(observed("other", send)), post("/messages")]);
	const rows = fixture.rows();
	assert.equal(rows.filter((r) => r.action === "provider.request").length, 1);
	assert.equal(rows.at(-1)?.wireStatus, "metadata");
	assert.ok(rows.every((row) => row.sessionId === "selected"));
	assert.doesNotMatch(fixture.read(), /private-fixture|"body"/);
	close?.();
	await drain(observed("selected", send));
	assert.equal(fixture.rows().length, rows.length);
});

test("the content switch alone never enables diagnostics", async (t) => {
	const fixture = setup(t);
	process.env.PA_LOG_LEVEL = "info";
	const { baseURL, received } = await endpoint(t);
	assert.equal(record(fixture.data), undefined);
	async function* send(): AsyncIterable<StreamChunk> {
		await (await fetch(baseURL + "/messages", { method: "POST", body: '{"model":"test"}' })).text();
		yield { type: "finish", reason: { kind: "stop" } };
	}
	assert.equal((await drain(observed("main", send))).length, 1);
	assert.deepEqual(received, ['{"model":"test"}']);
	assert.deepEqual(readdirSync(fixture.data), []);
});

test("unsupported transport, missing usage and consumer cancellation stay explicit", async (t) => {
	const fixture = setup(t);
	const close = record(fixture.data);
	fixture.cleanup(() => close?.());
	let closed = false;
	async function* mock(): AsyncIterable<StreamChunk> {
		try {
			yield { type: "text-delta", index: 0, text: "检验" };
			yield { type: "finish", reason: { kind: "stop" } };
		} finally {
			closed = true;
		}
	}
	for await (const chunk of observed("interrupt", mock)) {
		assert.equal(chunk.type, "text-delta");
		break;
	}
	assert.equal(closed, true);
	await drain(observed("missing", mock));
	const rows = fixture.rows();
	assert.deepEqual(
		rows.map((row) => row.action),
		["request", "interrupted", "request", "finish"],
	);
	for (const row of [rows[1], rows[3]]) {
		assert.equal(row.wireAttempts, 0);
		assert.equal(row.wireStatus, "unavailable");
		assert.equal(row.usageReported, false);
	}
});

test("Codex send hook records only the actual continuation frame", (t) => {
	const fixture = setup(t);
	const close = record(fixture.data);
	fixture.cleanup(() => close?.());
	const sessionId = "pa-main";
	const common = { sessionId, spanId: "span", cacheTrack: "foreground", cacheRoute: "route" };
	timeline.publish({ ...common, action: "request" });
	const delta = { input: [{ role: "user", content: "just-new" }], previous_response_id: "private-id" };
	const full = { input: [{ role: "user", content: "private-history" }, ...delta.input] };
	const frame = JSON.stringify({ type: "response.create", ...delta }, null, 2);
	providerSend("route:pa-main", full, delta, new Headers({ "session-id": "route" }), "ws", true, frame);
	timeline.publish({ ...common, action: "finish" });
	providerSend("route:pa-main", full, delta, new Headers(), "ws", true, frame);
	assert.doesNotMatch(fixture.read(), /private-id|private-history/);
	const frames = fixture.rows().filter((row) => row.action === "provider.request");
	assert.equal(frames.length, 1);
	assert.equal(frames[0].bytes, Buffer.byteLength(frame));
	assert.deepEqual(frames[0].body, {
		type: "response.create",
		input: delta.input,
		previous_response_id: "[redacted]",
	});
	const prefix = fixture.rows().find((row) => row.action === "provider.prefix");
	assert.equal(prefix?.delta, true);
	assert.equal(prefix?.count, 2);
	assert.equal(prefix?.sentItems, 1);
});

test("prefix failures reach the private trace and CLI with bounded diagnostics and no exception details", async (t) => {
	const fixture = setup(t, "metadata");
	const close = record(fixture.data);
	fixture.cleanup(() => close?.());
	const common = {
		sessionId: "pa-watch-trace", spanId: "prefix-failure", role: "watch",
		cacheTrack: "background", cacheRoute: "fixture",
	};
	timeline.publish({ ...common, action: "request" });
	const input = [{
		role: "assistant", phase: undefined, content: "sensitive-prompt",
		toJSON() {
			throw Object.assign(new Error("sensitive-error"), { name: "sensitive-name", code: "sensitive-code" });
		},
	}];
	const headers = new Headers({ "session-id": "fixture", "user-agent": "sensitive-header" });
	assert.doesNotThrow(() => providerSend("fixture:pa-watch-trace", { input }, { input }, headers, "sse"));
	timeline.publish({ ...common, action: "usage", cacheReadTokens: 11 });
	timeline.publish({ ...common, action: "finish" });
	const event = fixture.rows().find(row => row.action === "provider.prefix");
	const lines = await printed(fixture.data, "prefix", "watch");
	assert.equal(lines.length, 1);
	for (const row of [event, lines[0]]) {
		assert.equal(row?.status, "unavailable");
		assert.equal(row?.prefixStage, "sign");
		assert.equal(row?.prefixReason, "other");
		assert.equal(row?.transport, "sse");
		assert.equal(row?.attempt, 1);
		assert.equal(row?.parentSpanId, common.spanId);
	}
	assert.equal(lines[0].cacheReadTokens, 11);
	assert.doesNotMatch(fixture.read() + JSON.stringify(lines), /sensitive-|Error:|\.pa-prefix-key/);
});

test("Codex SSE captures zstd bytes and limits expanded bodies", async (t) => {
	const fixture = setup(t);
	const close = record(fixture.data);
	fixture.cleanup(() => close?.());
	const { baseURL } = await endpoint(t);
	const original = { input: [{ role: "user", content: "压缩正文" }] };
	const text = JSON.stringify(original);
	const compressed = zstdCompressSync(text);
	const tooLarge = zstdCompressSync(Buffer.alloc(8 * 1024 * 1024 + 1, 65));
	async function* send(): AsyncIterable<StreamChunk> {
		for (const body of [compressed, tooLarge]) {
			await (await fetch(baseURL + "/responses", { method: "POST", body })).text();
		}
		yield { type: "finish", reason: { kind: "stop" } };
	}
	await drain(observed("compressed", send));
	const [first, second] = fixture.rows().filter((row) => row.action === "provider.request");
	assert.equal(first.encoding, "zstd");
	assert.equal(first.bytes, compressed.byteLength);
	assert.equal(first.decodedBytes, Buffer.byteLength(text));
	assert.deepEqual(first.body, original);
	assert.equal(second.status, "oversize");
	assert.ok(!("body" in second));
});

test("restart seals a torn append, old mixed logs stay readable and expired traces are recoverable", async (t) => {
	const fixture = setup(t);
	mkdirSync(fixture.dir);
	const old = join(fixture.dir, "1000000000.jsonl");
	writeFileSync(old, '{"action":"expired"}\n');
	utimesSync(old, 0, 0);
	writeFileSync(
		join(fixture.dir, "1800000000.jsonl"),
		'{"action":"legacy","sessionId":"chosen","providerText":"Bearer unwanted-old"}\n',
	);
	const warn = t.mock.method(console, "warn", () => {});
	let close = record(fixture.data);
	timeline.publish({ action: "first", sessionId: "chosen" });
	close?.();
	const trash = join(fixture.dir, ".trash");
	const [moved] = readdirSync(trash);
	assert.match(moved, /^1000000000\.jsonl\./);
	assert.equal(readFileSync(join(trash, moved), "utf8"), '{"action":"expired"}\n');
	assert.deepEqual(warn.mock.calls[0].arguments.slice(1), ["1000000000.jsonl", moved]);
	appendFileSync(fixture.path(), 'null\n{"action":"torn');
	const before = fixture.read();
	close = record(fixture.data, () => {
		throw Error("memory temporarily unavailable");
	});
	timeline.publish({ action: "resumed", sessionId: "chosen" });
	close?.();
	assert.ok(fixture.read().startsWith(before + "\n"));
	const recovered = await printed(fixture.data, "show", "chosen");
	assert.doesNotMatch(JSON.stringify(recovered), /unwanted-old/);
	assert.deepEqual(
		recovered.map((row) => row.action),
		["legacy", "first", "resumed"],
	);
});
