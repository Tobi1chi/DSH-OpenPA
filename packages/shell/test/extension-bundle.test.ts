import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempDisposableSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";

const root = resolve(import.meta.dirname, "../../..");

test("the shipped launcher loads and removes the example in an isolated profile", () => {
  using temp = mkdtempDisposableSync(join(tmpdir(), "pa-bundle-"));
  const profile = join(temp.path, "home/profiles/pa");
  const bundle = "./ha";
  mkdirSync(profile, { recursive: true });
  cpSync(join(root, ".agents/skills/openpa-extend/assets/ha"), join(profile, bundle), { recursive: true });
  const launch = (operation: string, enabled: boolean) => {
    const result = spawnSync(process.execPath, [join(root, "bin/pa.mjs"), operation], {
      cwd: root,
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
  assert.match(dump, /- id: openpa-ha-mock/);
  assert.match(dump, /extensionTools/);
  assert.match(dump, /- id: pa-sense/);
  assert.match(dump, /- id: pa-shell/);
  const coding = dump.slice(dump.indexOf("- id: preset-coding"), dump.indexOf("- id: tool-coding"));
  assert.match(coding, /@deepseek-ai\/dsh-tool-skill/);
  assert.doesNotMatch(coding, /pa_ext_|dsh-skill-filesystem/);
  launch("setup", false);
  assert.ok(!manifest().includes(bundle));
  assert.doesNotMatch(launch("dump", false), /- id: openpa-ha-mock/);
});
