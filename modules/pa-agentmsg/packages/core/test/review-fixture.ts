import type { TestContext } from "node:test";
import { createCore } from "../src/index.ts";

export const timestamp = (wall: string) => Date.parse(`${wall}+08:00`);
export function reviewFixture(t: TestContext, start: string, dbPath = ":memory:", name = "主PA") {
  let now = timestamp(start);
  const wakes: string[] = [];
  const core = createCore({
    dbPath, now: () => now, timeZone: "Asia/Shanghai", imGateway: () => true,
    agents: [{ id: "main", name, main: true, subscribes: ["digest.morning"] },
      { id: "info", name: "注意力中枢", subscribes: ["sense.*"] }],
    kinds: { notify: { wake: true, wakeOwner: true } }, limits: { mergeWindowMs: 0 },
    transport: { status: () => "idle", wake(agent) { wakes.push(agent); }, sendUser() {} },
  });
  t.after(() => core.close());
  return {
    core, wakes, move: (wall: string) => { now = timestamp(wall); },
    time: () => now,
  };
}
