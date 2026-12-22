import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, mkdtempDisposableSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { recycleCommand, recycledLogs } from "../src/recycle.ts";

test("recover a recycled daylog or trace without overwriting the live file or discarding the original", () => {
  using temp = mkdtempDisposableSync(join(tmpdir(), "pa-recycle-"));
  const data = temp.path;
  assert.deepEqual(recycleCommand(data, []), []);
  for (const [dir, original] of [
    ["pa-mem/daylog", "2026-12-22.initial.jsonl"],
    ["developer-traces", "cycle-2026-12-21.jsonl"],
    ["developer-traces", "1797878460.jsonl"],
  ]) {
    const folder = join(data, dir);
    const trash = join(folder, ".trash");
    const id = randomUUID(), name = original + "." + id;
    mkdirSync(trash, { recursive: true });
    writeFileSync(join(folder, original), "current\n");
    writeFileSync(join(trash, name), "earlier\n");
    const item = recycledLogs(data).find(item => item.id === id);
    assert.ok(item);
    assert.equal(item.original, original);
    assert.equal(item.bytes, 8);
    const copy = recycleCommand(data, ["recover", id]);
    assert.ok("recovered" in copy);
    assert.equal(readFileSync(join(data, copy.recovered), "utf8"), "earlier\n");
    assert.throws(() => recycleCommand(data, ["recover", id]), { code: "EEXIST" });
    assert.equal(readFileSync(join(trash, name), "utf8"), "earlier\n");
    assert.equal(readFileSync(join(folder, original), "utf8"), "current\n");
  }
  assert.equal(recycledLogs(data).length, 3);
  assert.throws(() => recycleCommand(data, ["recover", "../active"]));
  assert.throws(() => recycleCommand(data, ["purge"]));
});

test("the manifest ignores unrelated files, ambiguous ids and links", { skip: process.platform === "win32" }, () => {
  using temp = mkdtempDisposableSync(join(tmpdir(), "pa-recycle-"));
  const data = temp.path, trash = join(data, "developer-traces", ".trash"), id = randomUUID();
  mkdirSync(trash, { recursive: true });
  writeFileSync(join(trash, "other." + randomUUID()), "ignore");
  const first = join(trash, "cycle-initial.jsonl." + id);
  writeFileSync(first, "fixture");
  symlinkSync(first, join(trash, "1000000000.jsonl." + randomUUID()));
  assert.equal(recycledLogs(data).length, 1);
  symlinkSync(trash, join(data, "recovered-logs"));
  assert.throws(() => recycleCommand(data, ["recover", id]), /恢复目录/);
  assert.equal(existsSync(join(trash, id + "-cycle-initial.jsonl")), false);
  writeFileSync(join(trash, "1000000001.jsonl." + id), "other fixture");
  assert.throws(() => recycleCommand(data, ["recover", id]), /没有唯一/);
});
