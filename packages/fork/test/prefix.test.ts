import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { mkdirSync, mkdtempDisposableSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { prefixTracker, providerSend } from "../src/prefix.ts";

type Fields = Record<string, unknown>;
const headers = new Headers({ "session-id": "fixture", "user-agent": "private-agent" });
const id = "fixture:pa-main";
const tools = [{ type: "function", name: "lookup", parameters: { type: "object" } }];
const body = (input: Fields[]) => ({ model: "fixture", input, tools, prompt_cache_key: "fixture" });

function tracker(t: TestContext) {
	const tmp = mkdtempDisposableSync(join(tmpdir(), "pa-prefix-"));
	const dir = join(tmp.path, "developer-traces");
	const key = Buffer.alloc(32, 7);
	writeFileSync(join(tmp.path, ".pa-prefix-key"), key);
	const rows: Fields[] = [];
	const open = () => prefixTracker(dir, (row) => rows.push(row), Infinity);
	let sink = open();
	t.after(() => {
		sink.dispose();
		tmp.remove();
	});
	function request(spanId: string, sessionId = "pa-main") {
		sink.event({ action: "request", spanId, sessionId, cacheTrack: "foreground", cacheRoute: "fixture" });
	}
	function send(spanId: string, input: Fields[]) {
		request(spanId);
		const full = body(input);
		providerSend(id, full, full, headers, "sse");
		return rows.at(-1) ?? assert.fail("missing prefix record");
	}
	return {
		dir, key, request, rows, send,
		restart() { sink.dispose(); sink = open(); },
		snapshot() { return JSON.parse(readFileSync(join(dir, "prefix", "main.json"), "utf8")); },
	};
}

// Use the installed Responses renderer to reproduce DSH's foreign replay.
// No provider login, inference, or network access is needed.
async function foreignHistory(): Promise<Fields[]> {
	const url = new URL("./api/openai-responses-shared.js", import.meta.resolve("@earendil-works/pi-ai"));
	const { convertResponsesMessages } = await import(url.href);
	const model = { id: "fixture", provider: "openai-codex", api: "openai-codex-responses", input: ["text"] };
	const source = { provider: "deepseek", model: "previous", api: "dsh-foreign", role: "assistant", timestamp: 1 };
	const messages = [
		{ role: "user", content: "question", timestamp: 0 },
		{ ...source, content: [
			{ type: "text", text: "private-answer" },
			{ type: "toolCall", id: "call_0", name: "lookup", arguments: { query: "private-argument" } },
		], stopReason: "toolUse" },
		{ role: "toolResult", toolCallId: "call_0", toolName: "lookup", content: [{ type: "text", text: "private-result" }], isError: false, timestamp: 2 },
		{ ...source, content: [{ type: "text", text: "finished" }], stopReason: "stop" },
	];
	return convertResponsesMessages(model, { messages }, new Set([model.provider]));
}

test("Pi-AI foreign text, tool call and mixed replay retain the v1 wire fingerprints", async (t) => {
	const input = await foreignHistory();
	assert.deepEqual(input.map(item => item.role ?? item.type),
		["user", "assistant", "function_call", "function_call_output", "assistant"]);
	for (const [i, field] of [[1, "phase"], [2, "id"]] as const) {
		assert.ok(Object.hasOwn(input[i], field));
		assert.equal(input[i][field], undefined);
	}
	const f = tracker(t);
	const mac = (value: unknown) => createHmac("sha256", f.key).update(JSON.stringify(value)).digest("hex");
	for (const history of [[input[1]], input.slice(2, 4), input]) {
		const wire = JSON.parse(JSON.stringify(history)) as Fields[];
		f.send("wire", wire);
		const before = f.snapshot();
		f.restart();
		const row = f.send("memory", history);
		assert.equal(row.status, "intact");
		assert.equal(row.restored, true);
		assert.equal(row.commonItems, history.length);
		const after = f.snapshot();
		assert.equal(after.keyId, mac("OpenPA prefix v1"));
		assert.deepEqual(after.items, before.items);
		assert.deepEqual(after.items.map((x: Fields) => x.digest), wire.map(mac));
		assert.doesNotMatch(JSON.stringify([after, row]), /private-|question|call_0/);
	}
	assert.ok(!Object.hasOwn(f.snapshot().items[1].fields, "phase"));
	assert.ok(!Object.hasOwn(f.snapshot().items[2].fields, "id"));
	assert.ok(Object.hasOwn(input[1], "phase") && Object.hasOwn(input[2], "id"));
});

test("omitted object fields, array slots, nulls and real edits follow JSON wire semantics", (t) => {
	const f = tracker(t);
	const first = { role: "assistant", content: [null, {}] };
	assert.equal(f.send("seed", [first]).status, "baseline");
	assert.equal(f.send("missing", [{ ...first, phase: undefined, id: undefined, content: [undefined, { id: undefined }] }]).status, "intact");
	for (const [name, value] of [["phase", null], ["phase", "final_answer"], ["id", "msg_1"],
		["arguments", "{}"], ["content", ["changed"]]] as const) {
		f.send("before", [first]);
		const row = f.send("after", [{ ...first, [name]: value }]);
		assert.equal(row.status, "diverged");
		assert.equal(row.firstChangedItem, 0);
		assert.equal(row.firstChangedField, name);
	}
});

test("WS continuation and SSE retry use the same complete pre-dispatch history", async (t) => {
	const f = tracker(t);
	const input = await foreignHistory();
	f.send("root", input);
	const delta = { input: [{ role: "user", content: "next" }], previous_response_id: "private-previous" };
	const full = body([...input, ...delta.input]);
	f.request("child", "pa-recall-fixture");
	const child = "fixture:pa-recall-fixture";
	providerSend(child, full, delta, headers, "ws", true);
	providerSend(child, full, full, headers, "sse");
	for (const row of f.rows.slice(1)) {
		assert.equal(row.status, "intact");
		assert.equal(row.referenceSpanId, "root");
		assert.equal(row.commonItems, input.length);
		assert.equal(row.count, full.input.length);
	}
	assert.deepEqual(f.rows.slice(1).map(r => [r.attempt, r.transport, r.sentItems, r.delta]),
		[[1, "ws", 1, true], [2, "sse", full.input.length, false]]);
});

test("sign, save and diagnostic sink failures stay isolated and retries keep their reference", (t) => {
	const f = tracker(t);
	const input = [{ role: "user", content: "private-prompt" }];
	f.send("good", input);
	f.request("retry");
	const circular: Fields = {};
	circular.output = circular;
	const bad = body([circular]);
	const full = body(input);
	assert.doesNotThrow(() => providerSend(id, bad, bad, headers, "ws"));
	const failed = f.rows.at(-1);
	assert.equal(failed?.prefixStage, "sign");
	assert.equal(failed?.prefixReason, "type");
	providerSend(id, full, full, headers, "sse");
	assert.equal(f.rows.at(-1)?.attempt, 2);
	assert.equal(f.rows.at(-1)?.referenceSpanId, "good");
	mkdirSync(join(f.dir, "prefix", "main.json.tmp"));
	const save = f.send("blocked", [{ role: "assistant", content: "private-text" }]);
	assert.equal(save.status, "unavailable");
	assert.equal(save.prefixStage, "save");
	assert.equal(save.prefixReason, "path");
	assert.equal(f.snapshot().spanId, "retry");
	assert.doesNotMatch(JSON.stringify(f.rows), /private-|circular|EISDIR|\.tmp/);
	const broken = prefixTracker(f.dir, () => { throw Error("sink unavailable"); }, Infinity);
	try {
		broken.event({ action: "request", sessionId: "test", cacheRoute: "sink", spanId: "s", cacheTrack: "background" });
		assert.doesNotThrow(() => providerSend("sink:test", full, full, headers, "sse"));
	} finally {
		broken.dispose();
	}
});
