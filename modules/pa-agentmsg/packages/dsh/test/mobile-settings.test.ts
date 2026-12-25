import assert from "node:assert/strict";
import { test } from "node:test";
import type { QuietHours } from "@pa-agentmsg/core";
import { mobileSettings, type SettingsWriter } from "../src/mobile-settings.ts";

function setup(overrides: Partial<Parameters<typeof mobileSettings>[0]> = {}) {
  const now = Date.parse("2026-12-25T10:00:00Z");
  const quiet: QuietHours = { enabled: false, start: "23:30", end: "07:30" };
  const writes: { ns: string; path: string; value: unknown }[] = [];
  let applied = 0;
  const writer: SettingsWriter = {
    async mutate(ns, ops) {
      for (const op of ops) {
        writes.push({ ns, path: op.path.join("."), value: op.value });
        if (op.path[0] === "quietHours") Object.assign(quiet, { [op.path[1] ?? ""]: op.value });
      }
    },
  };
  const settings = mobileSettings({
    entry: "pa-agentmsg", main: "main", settings: () => writer,
    providers: () => [{ id: "a", name: "甲" }, { id: "b", name: "" }, { id: "slow", name: "慢" }],
    models: async provider => {
      if (provider === "b") throw new Error("signed out");
      if (provider === "slow") return new Promise(() => {});
      return [{ provider, id: "flash", name: "Flash" }, { provider, id: "org/pro", name: "" }];
    },
    current: () => ({ provider: "a", model: "flash" }), quiet: () => quiet, dailyCap: () => 5,
    applyModel: () => { applied++; }, now: () => now, listTimeoutMs: 20, ...overrides,
  });
  return { settings, writes, quiet, now, applied: () => applied };
}

test("the phone sees current values and only the models that answered", async () => {
  const { settings } = setup();
  assert.deepEqual(await settings.read(), {
    model: { current: "a/flash", options: [
      { id: "a/flash", name: "Flash", provider: "甲" }, { id: "a/org/pro", name: "org/pro", provider: "甲" },
    ] },
    quiet: { enabled: false, start: "23:30", end: "07:30", until: null },
    dailyNotifyCap: 5,
  });
});

test("each change writes one live field", async () => {
  const s = setup();
  assert.equal(await s.settings.write({ model: "a/org/pro" }), undefined);
  assert.equal(s.applied(), 1);
  assert.equal(await s.settings.write({ quietMinutes: 60 }), undefined);
  assert.equal((await s.settings.read() as { quiet: { until: string } }).quiet.until, "2026-12-25T11:00:00.000Z");
  assert.equal(await s.settings.write({ quietMinutes: 0 }), undefined);
  assert.equal((await s.settings.read() as { quiet: { until: string | null } }).quiet.until, null);
  assert.equal(await s.settings.write({ quietDaily: true }), undefined);
  assert.equal(await s.settings.write({ dailyNotifyCap: 10 }), undefined);
  assert.deepEqual(s.writes.map(w => [w.ns, w.path, w.value]), [
    ["pa-agentmsg", "roleModels.main", "a/org/pro"],
    ["pa-agentmsg", "quietHours.until", "2026-12-25T11:00:00.000Z"],
    ["pa-agentmsg", "quietHours.until", ""],
    ["pa-agentmsg", "quietHours.enabled", true],
    ["pa-agentmsg", "limits.dailyNotifyCap", 10],
  ]);
});

test("unknown models, odd values and other fields are refused without writing", async () => {
  const s = setup();
  for (const [change, reason] of [
    [{ model: "a/none" }, "unknown-model"], [{ quietMinutes: -1 }, "invalid-duration"], [{ quietMinutes: 1441 }, "invalid-duration"],
    [{ quietMinutes: NaN }, "invalid-duration"], [{ dailyNotifyCap: 0 }, "invalid-level"], [{ externalMail: false }, "invalid-change"],
    [{}, "invalid-change"], [{ quietDaily: true, dailyNotifyCap: 2 }, "invalid-change"],
  ] as const) assert.equal(await s.settings.write(change), reason);
  assert.deepEqual(s.writes, []);
  assert.equal(await setup({ settings: () => undefined }).settings.write({ quietDaily: true }), "settings-unavailable");
});
