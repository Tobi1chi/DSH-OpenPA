import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Core, CoreOptions, Batch, UserMessage, UserDelivery } from "../../../packages/core/src/index.ts";
export const source = process.env.CORE ?? new URL("../../../packages/core/src/index.ts", import.meta.url).href;
const { createCore } = await import(source);
export type Rig = ReturnType<typeof rig>;
export type Options = Partial<CoreOptions> & { start?: number; gw?: boolean; wakeThrows?(): boolean };

export const AGENTS = [
  { id: "main", name: "主PA", main: true, can: ["和用户说话"] },
  { id: "info", name: "信息聚合", can: ["看邮件", "判断重要程度"], subscribes: ["mail.*"] },
  { id: "web", name: "浏览器", can: ["查网页", "查餐厅"] },
];
let seq = 0;
export function rig(o: Options = {}, gateway = false) {
  let now = o.start ?? Date.parse("2026-12-01T10:00:00+08:00");
  const wakes: [string, string][] = [], users: [string, UserMessage][] = [], st: Record<string, string> = { main: "idle", info: "idle", web: "idle" };
  const dbPath = o.dbPath ?? join(mkdtempSync(join(tmpdir(), "am-")), "a.db");
  const transport = {
    status: (a: string) => st[a], wake: (a: string, mode: string) => { if (o.wakeThrows?.()) throw new Error("x"); wakes.push([a, mode]); },
    sendUser: (a: string, d: UserMessage) => { users.push([a, d]); },
  };
  const r0 = { gw: o.gw ?? true };
  const core: Core = createCore({ dbPath, agents: o.agents ?? AGENTS, transport, now: () => now, limits: o.limits, kinds: o.kinds, statuses: o.statuses, fields: o.fields, filterExternal: o.filterExternal, ...(gateway ? { imGateway: () => r0.gw } : {}) });
  const turns: Record<string, number> = {};
  const r = {
    r0, core, wakes, users, st, dbPath, get now() { return now; },
    adv: async (ms: number) => { now += ms; await core.tick(); await settleMicro(); },
    // run one whole turn like the host would
    turn: async (a: string, body?: (b: Batch | null) => unknown, outcome: Parameters<Core["settle"]>[1]["outcome"] = "completed", userIds?: string[]) => {
      const t = (turns[a] ?? 0) + 1;
      turns[a] = t;
      st[a] = "running";
      const b = core.take(a, { turn: t, step: 1, token: !userIds, userIds });
      try { await body?.(b); } finally { core.settle(a, { turn: t, outcome }); st[a] = "idle"; core.idle(a); }
      return b;
    },
    take: (a: string, p: Parameters<Core["take"]>[1]) => core.take(a, p),
    ev: (x: object = {}) => ({ id: "e" + ++seq, source: "pa-mail", kind: "mail.new", occurredAt: new Date(now).toISOString(), asked: false, summary: "老王来信：周五吃饭改到下周？", refs: ["mail:881"], trust: "external", ...x }),
    um: (x: object = {}) => ({ id: "u" + ++seq, channel: "feishu", conversation: "c1", at: new Date(now).toISOString(), text: "发吧", attachments: [], ...x }),
  };
  core.recover("main"); core.recover("info"); core.recover("web");
  return r;
}
export const settleMicro = () => new Promise(r => setTimeout(r, 15));
export const recip = (over: object = {}) => { const got: UserDelivery[] = []; return { got, r: { async deliver(d: UserDelivery) { got.push(d); return { delivered: true, channel: "feishu" }; }, ...over } }; };
export const topic = (r: Rig, from = "info", a: object = {}) => r.core.openTopic(from, { goal: "和老王改约" + ++seq + "号" + Math.random().toString(36), with: ["web"], ...a }).topic;
