import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempDisposableSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";

const repo = resolve(import.meta.dirname, "../../..");
const extension = resolve(import.meta.dirname, "..");

test("the launcher loads and removes the standalone openpa-ha bundle in an isolated profile", () => {
  using temp = mkdtempDisposableSync(join(tmpdir(), "pa-ha-bundle-"));
  const profile = join(temp.path, "home/profiles/pa");
  const bundle = "./pa-ha";
  mkdirSync(profile, { recursive: true });
  cpSync(extension, join(profile, "pa-ha"), {
    recursive: true,
    filter: source => !source.includes("/node_modules") && !source.endsWith("/.git"),
  });
  const launch = (operation, enabled) => {
    const result = spawnSync(process.execPath, [join(repo, "bin/pa.mjs"), operation], {
      cwd: repo,
      env: {
        PATH: process.env.PATH, HOME: temp.path, PA_RUN: temp.path, PA_ENV: join(temp.path, "empty.env"),
        PA_OFF: "@pa-remote/dsh,@pa-mail/dsh,@pa-browser/dsh,@pa-ui/dsh,@pa-imgateway/dsh",
        ...(enabled ? { PA_TEST_BUNDLE: bundle, PA_EXTENSION_TOOLS: "pa_ext_ha_light" } : {}),
      },
      encoding: "utf8", timeout: 15000,
    });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
  };
  launch("setup", true);
  const manifest = () => JSON.parse(readFileSync(join(profile, "package.json"), "utf8")).dsh.profile.bundles;
  assert.equal(manifest().at(-1), bundle);
  const dump = launch("dump", true);
  assert.match(dump, /- id: openpa-ha\b/);
  assert.match(dump, /extensionTools/);
  assert.match(dump, /- id: pa-sense/);
  assert.match(dump, /- id: pa-shell/);
  launch("setup", false);
  assert.ok(!manifest().includes(bundle));
  assert.doesNotMatch(launch("dump", false), /- id: openpa-ha\b/);
});
