import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, lstatSync, mkdtempDisposableSync, mkdirSync, readFileSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import {
  cleanupHaConfig, dataDirectory, loadHaConfig, parseHaConfig, writeHaConfig,
} from "../src/config.mjs";

const cli = fileURLToPath(new URL("../bin/pa-ha.mjs", import.meta.url));

function runCli(args, input) {
  return spawnSync(process.execPath, [cli, ...args], {
    input: input ?? undefined,
    encoding: "utf8",
    timeout: 10_000,
  });
}

test("parseHaConfig validates URL, entities, control scope and rejects embedded credentials", () => {
  const parsed = parseHaConfig({
    url: "http://127.0.0.1:8123/",
    entities: ["light.study", "sensor.temp", "light.study"],
    control: ["light.study"],
  });
  assert.equal(parsed.url, "http://127.0.0.1:8123");
  assert.deepEqual(parsed.entities, ["light.study", "sensor.temp"]);
  assert.deepEqual(parsed.control, ["light.study"]);
  assert.equal(parsed.enabled, true);
  assert.deepEqual(parsed.reconnect, { minDelayMs: 1000, maxDelayMs: 30000 });
  assert.equal(parsed.confirmTimeoutMs, 5000);

  assert.throws(() => parseHaConfig({ url: "ftp://example", entities: ["light.study"] }), /http/);
  assert.throws(() => parseHaConfig({ url: "http://user:pass@host:8123", entities: ["light.study"] }), /用户名|密码/);
  assert.throws(() => parseHaConfig({ url: "http://host:8123", entities: ["light.study"], token: "x" }), /凭据/);
  assert.throws(() => parseHaConfig({ url: "http://host:8123", entities: ["light.study"], accessToken: "x" }), /凭据/);
  assert.throws(() => parseHaConfig({ url: "http://host:8123", entities: ["light.study"], control: ["light.other"] }), /在 entities/);
  assert.throws(() => parseHaConfig({ url: "http://host:8123", entities: ["sensor.temp"], control: ["sensor.temp"] }), /只允许 light/);
  assert.equal(parseHaConfig({ url: "http://host:8123", entities: ["sensor.temp"], control: "all" }).control, "all");
  assert.throws(() => parseHaConfig({ url: "http://host:8123", entities: ["sensor.temp"], control: "some" }), /control/);
  assert.throws(() => parseHaConfig({ url: "http://host:8123", entities: [] }), /至少需要/);
  assert.throws(() => parseHaConfig({ url: "http://host:8123", entities: ["light.study"], surprise: true }), /未知配置项/);
  assert.throws(() => parseHaConfig({ url: "http://host:8123", entities: ["light.study"], reconnect: { minDelayMs: 100, maxDelayMs: 50 } }), /不能小于/);
  assert.throws(() => parseHaConfig({ url: "http://host:8123", entities: ["light.study"], tokenEnv: "bad-name" }), /环境变量名/);
});

test("configure writes private files, keeps token out of config and output, and show redacts", () => {
  using temp = mkdtempDisposableSync(join(tmpdir(), "pa-ha-config-"));
  const secret = "synthetic-super-secret-token";
  const configured = runCli([
    "configure", "--data-dir", temp.path, "--url", "http://127.0.0.1:8123/",
    "--entities", "light.study,sensor.temp", "--control", "light.study",
    "--token-stdin", "--confirm-timeout-ms", "250",
  ], `${secret}\n`);
  assert.equal(configured.status, 0, configured.stderr);
  assert.ok(!configured.stdout.includes(secret));
  assert.ok(!configured.stderr.includes(secret));
  const dir = join(temp.path, "pa-ha");
  assert.equal(statSync(dir).mode & 0o777, 0o700);
  const configPath = join(dir, "config.json");
  const secretsPath = join(dir, "secrets.json");
  assert.equal(statSync(configPath).mode & 0o777, 0o600);
  assert.equal(statSync(secretsPath).mode & 0o777, 0o600);
  assert.ok(!readFileSync(configPath, "utf8").includes(secret));
  assert.equal(JSON.parse(readFileSync(secretsPath, "utf8")).accessToken, secret);
  const loaded = loadHaConfig(dataDirectory(temp.path));
  assert.equal(loaded.ok, true);
  assert.equal(loaded.token, secret);
  assert.equal(loaded.credential, "secrets.json");
  assert.equal(loaded.config.confirmTimeoutMs, 250);

  const shown = runCli(["show", "--data-dir", temp.path]);
  assert.equal(shown.status, 0, shown.stderr);
  assert.match(shown.stdout, /Home Assistant/);
  assert.ok(!shown.stdout.includes(secret));
});

test("loose secrets permissions are rejected and missing secrets are reported without leaking", () => {
  using temp = mkdtempDisposableSync(join(tmpdir(), "pa-ha-perm-"));
  const dir = dataDirectory(temp.path);
  writeHaConfig(dir, {
    url: "http://127.0.0.1:8123", entities: ["light.study"], control: ["light.study"],
  }, "token-1");
  chmodSync(join(dir, "secrets.json"), 0o644);
  const rejected = loadHaConfig(dir);
  assert.equal(rejected.ok, false);
  assert.equal(rejected.status, "needs-config");
  assert.match(rejected.detail, /权限过宽/);
  assert.ok(!rejected.detail.includes("token-1"));

  chmodSync(join(dir, "secrets.json"), 0o600);
  assert.equal(loadHaConfig(dir).ok, true);

  writeFileSync(join(dir, "secrets.json"), "{ not json", { mode: 0o600 });
  const bad = loadHaConfig(dir);
  assert.equal(bad.ok, false);
  assert.match(bad.detail, /JSON/);

  const tokenEnvDir = dataDirectory(join(temp.path, "env"));
  mkdirSync(tokenEnvDir, { recursive: true, mode: 0o700 });
  writeFileSync(join(tokenEnvDir, "config.json"), JSON.stringify({
    url: "http://127.0.0.1:8123", entities: ["light.study"], tokenEnv: "PA_HA_TEST_TOKEN",
  }), { mode: 0o600 });
  const missing = loadHaConfig(tokenEnvDir, {});
  assert.equal(missing.ok, false);
  assert.match(missing.detail, /PA_HA_TEST_TOKEN/);
  const present = loadHaConfig(tokenEnvDir, { PA_HA_TEST_TOKEN: "from-env" });
  assert.equal(present.ok, true);
  assert.equal(present.token, "from-env");
  assert.equal(present.credential, "env:PA_HA_TEST_TOKEN");

  const missingConfig = loadHaConfig(dataDirectory(join(temp.path, "empty")), {});
  assert.equal(missingConfig.ok, false);
  assert.equal(missingConfig.status, "needs-config");
});

test("configure supports token-env, rejects --token, and cleanup requires explicit --yes", () => {
  using temp = mkdtempDisposableSync(join(tmpdir(), "pa-ha-clean-"));
  const rejected = runCli([
    "configure", "--data-dir", temp.path, "--url", "http://127.0.0.1:8123",
    "--entities", "light.study", "--token", "secret",
  ]);
  assert.notEqual(rejected.status, 0);
  assert.match(rejected.stderr, /token-stdin/);

  const envConfigured = runCli([
    "configure", "--data-dir", temp.path, "--url", "http://127.0.0.1:8123",
    "--entities", "light.study", "--control", "light.study", "--token-env", "PA_HA_TOKEN",
  ]);
  assert.equal(envConfigured.status, 0, envConfigured.stderr);
  const dir = dataDirectory(temp.path);
  assert.ok(existsSync(join(dir, "config.json")));
  assert.ok(!existsSync(join(dir, "secrets.json")));
  assert.match(readFileSync(join(dir, "config.json"), "utf8"), /tokenEnv/);

  const refused = runCli(["cleanup", "--data-dir", temp.path]);
  assert.notEqual(refused.status, 0);
  assert.ok(existsSync(dir));
  assert.match(refused.stdout, /--yes/);

  const cleaned = runCli(["cleanup", "--data-dir", temp.path, "--yes"]);
  assert.equal(cleaned.status, 0, cleaned.stderr);
  assert.ok(!existsSync(dir));
  assert.throws(() => cleanupHaConfig(temp.path), /拒绝清理/);
  const missing = cleanupHaConfig(dir);
  assert.equal(missing.existed, false);
  assert.deepEqual(missing.removed, []);
  assert.deepEqual(missing.preserved, []);
});

test("cleanup removes only managed config and secrets, preserving unrelated files and directories", () => {
  using temp = mkdtempDisposableSync(join(tmpdir(), "pa-ha-cleanup-safe-"));
  const dir = dataDirectory(temp.path);
  writeHaConfig(dir, {
    url: "http://127.0.0.1:8123", entities: ["light.study"], control: ["light.study"],
  }, "managed-token");
  writeFileSync(join(dir, "unrelated-backup.txt"), "keep this backup\n");
  mkdirSync(join(dir, "notes"), { mode: 0o700 });
  writeFileSync(join(dir, "notes", "keep.md"), "nested note\n");
  const outside = join(temp.path, "outside");
  mkdirSync(outside, { mode: 0o700 });
  writeFileSync(join(outside, "target.txt"), "external target\n");
  symlinkSync(join(outside, "target.txt"), join(dir, "link-to-outside.txt"));

  const refused = runCli(["cleanup", "--data-dir", temp.path]);
  assert.notEqual(refused.status, 0);
  assert.match(refused.stdout, /只清理/);
  assert.ok(existsSync(join(dir, "config.json")));
  assert.ok(existsSync(join(dir, "secrets.json")));
  assert.ok(existsSync(join(dir, "unrelated-backup.txt")));

  const cleaned = runCli(["cleanup", "--data-dir", temp.path, "--yes"]);
  assert.equal(cleaned.status, 0, cleaned.stderr);
  assert.ok(!existsSync(join(dir, "config.json")));
  assert.ok(!existsSync(join(dir, "secrets.json")));
  assert.ok(existsSync(dir), "directory containing unrelated entries must be preserved");
  assert.equal(readFileSync(join(dir, "unrelated-backup.txt"), "utf8"), "keep this backup\n");
  assert.equal(readFileSync(join(dir, "notes", "keep.md"), "utf8"), "nested note\n");
  assert.equal(lstatSync(join(dir, "link-to-outside.txt")).isSymbolicLink(), true);
  assert.equal(readFileSync(join(outside, "target.txt"), "utf8"), "external target\n");
  assert.match(cleaned.stdout, /config\.json/);
  assert.match(cleaned.stdout, /secrets\.json/);
  assert.match(cleaned.stdout, /已保留目录/);
  assert.match(cleaned.stdout, /unrelated-backup\.txt/);
  assert.match(cleaned.stdout, /link-to-outside\.txt/);
});

test("cleanup refuses a symlinked pa-ha directory and never follows file symlinks", () => {
  using temp = mkdtempDisposableSync(join(tmpdir(), "pa-ha-cleanup-links-"));
  const outside = join(temp.path, "outside");
  mkdirSync(outside, { mode: 0o700 });
  writeFileSync(join(outside, "config.json"), "external config\n");
  writeFileSync(join(outside, "secrets.json"), "external secrets\n");
  writeFileSync(join(outside, "unrelated-backup.txt"), "keep backup\n");
  const linkedBase = join(temp.path, "linked-data");
  mkdirSync(linkedBase, { mode: 0o700 });
  const linkedDir = dataDirectory(linkedBase);
  symlinkSync(outside, linkedDir);

  const linked = runCli(["cleanup", "--data-dir", linkedBase, "--yes"]);
  assert.notEqual(linked.status, 0);
  assert.match(linked.stderr, /符号链接/);
  assert.equal(lstatSync(linkedDir).isSymbolicLink(), true);
  assert.equal(readFileSync(join(outside, "config.json"), "utf8"), "external config\n");
  assert.equal(readFileSync(join(outside, "secrets.json"), "utf8"), "external secrets\n");
  assert.equal(readFileSync(join(outside, "unrelated-backup.txt"), "utf8"), "keep backup\n");

  const realBase = join(temp.path, "real-data");
  const realDir = dataDirectory(realBase);
  mkdirSync(realDir, { recursive: true, mode: 0o700 });
  const targets = join(temp.path, "targets");
  mkdirSync(targets, { mode: 0o700 });
  writeFileSync(join(targets, "config-target"), "do not delete config target\n");
  writeFileSync(join(targets, "secrets-target"), "do not delete secrets target\n");
  symlinkSync(join(targets, "config-target"), join(realDir, "config.json"));
  symlinkSync(join(targets, "secrets-target"), join(realDir, "secrets.json"));
  writeFileSync(join(realDir, "other.txt"), "keep other\n");

  const links = runCli(["cleanup", "--data-dir", realBase, "--yes"]);
  assert.equal(links.status, 0, links.stderr);
  assert.equal(lstatSync(join(realDir, "config.json")).isSymbolicLink(), true);
  assert.equal(lstatSync(join(realDir, "secrets.json")).isSymbolicLink(), true);
  assert.equal(readFileSync(join(targets, "config-target"), "utf8"), "do not delete config target\n");
  assert.equal(readFileSync(join(targets, "secrets-target"), "utf8"), "do not delete secrets target\n");
  assert.equal(readFileSync(join(realDir, "other.txt"), "utf8"), "keep other\n");
  assert.match(links.stdout, /没有本插件的 config\.json 或 secrets\.json/);
  assert.match(links.stdout, /已保留目录/);
  assert.match(links.stdout, /other\.txt/);
});
