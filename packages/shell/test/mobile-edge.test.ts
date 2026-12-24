import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempDisposableSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { test, type TestContext } from "node:test";
import { createCore } from "../../../modules/pa-agentmsg/packages/core/src/index.ts";
import { resolveConfig } from "../../../modules/pa-remote/src/core/config.ts";
import { createEdge } from "../../../modules/pa-remote/src/core/edge.ts";
import { UnifiedPairStore } from "../../../modules/pa-remote/src/core/pair-store.ts";
import { createGateway } from "../../../modules/pa-sense/packages/dsh/src/gateway.ts";

// Phone sync -> Sense queue -> message bus, with the shipped implementations and a synthetic phone.
async function setup(t: TestContext) {
  const tmp = mkdtempDisposableSync(join(tmpdir(), "pa-mobile-edge-"));
  const config = resolveConfig({ dataDir: tmp.path });
  const pairs = new UnifiedPairStore(config.appStateDir, config.gatewayStateDir);
  const db = pairs.openAppDb();
  db.prepare("INSERT INTO device (id,name,platform,tokenHash,created) VALUES (?,?,?,?,?)")
    .run("phone", "模拟手机", "android", createHash("sha256").update("token").digest("hex"), Date.now());
  const core = createCore({
    dbPath: ":memory:", agents: [{ id: "a", name: "主助理", main: true }, { id: "b", name: "信息助理" }],
    transport: { status: () => "idle", wake() {}, sendUser() {} },
  });
  core.watch("b", { source: "mobile-edge", event: "report", filter: {
    entity: "phone.notifications", event: ["notification.posted", "notification.updated"] } });
  base = Date.now() + 1000;
  const edge = createEdge(config);
  let online = true;
  const gateway = createGateway({ dataDir: tmp.path, bus: () => online ? core : undefined });
  const remove = gateway.register(edge.source);
  await new Promise<void>(resolve => setImmediate(resolve));
  t.after(async () => { await remove(); await gateway.close(); edge.close(); core.close(); db.close(); tmp.remove(); });
  const queue = new DatabaseSync(join(tmp.path, "pa-sense", "sense.sqlite"), { readOnly: true });
  t.after(() => queue.close());
  let turn = 0;
  return {
    pairs, edge, gateway,
    online(value: boolean) { online = value; },
    queued: () => JSON.stringify(queue.prepare("SELECT payload FROM outgoing").all()),
    rotate: (secret: string) => db.prepare("UPDATE device SET tokenHash=? WHERE id='phone'").run(createHash("sha256").update(secret).digest("hex")),
    sync: (...reports: object[]) => edge.sync("phone", "token", { v: 1, reports }),
    async inbox() {
      await gateway.flush();
      const batch = core.take("b", { turn: ++turn, step: 1, token: true });
      return { text: batch?.text ?? "", count: batch?.messageIds.length ?? 0 };
    },
  };
}
// Subscriptions ignore samples older than themselves, so each test sets its own clock after subscribing.
let base = 0;
const notice = (id: string, revision: number, phase: string, text: string) => ({ id, kind: "report", at: base + revision, data: {
  entity: "phone.notifications", source: "android", event: "notification." + phase, at: base + revision, instance: "one", revision,
  state: { key: "0|bank|1", app: "org.example.bank", title: "模拟银行", text, at: base } } });

test("one subscribed notification reaches the agent once despite retries, bus outages and duplicate rules", async t => {
  const h = await setup(t);
  h.online(false);
  await h.sync(notice("a", 1, "posted", "付款 12.50 元"));
  await h.sync(notice("a", 1, "posted", "付款 12.50 元"), notice("b", 1, "posted", "付款 12.50 元"));
  assert.equal((await h.inbox()).count, 0);
  h.online(true);
  const first = await h.inbox();
  assert.equal(first.count, 1);
  assert.match(first.text, /12\.50/);
  await h.sync(notice("c", 1, "posted", "付款 12.50 元"), notice("d", 3, "removed", "付款 12.50 元"));
  assert.equal((await h.inbox()).count, 0, "removal is outside the subscription");
  await h.sync(notice("e", 2, "updated", "更正为 21.50 元"));
  const late = await h.inbox();
  assert.equal(late.count, 1);
  assert.match(late.text, /21\.50/);
});

for (const how of ["revoked", "token rotated"] as const) {
  test("a notification still queued in Sense is erased once the phone is unpaired: " + how, async t => {
    const h = await setup(t);
    h.online(false);
    await h.sync(notice("a", 1, "posted", "付款 12.50 元"));
    await h.gateway.flush(); // A later flush would otherwise join this round.
    assert.match(h.queued(), /12\.50/);
    if (how === "revoked") await h.pairs.revokeDevice("phone");
    else h.rotate("new-token");
    await h.gateway.flush();
    assert.doesNotMatch(h.queued(), /12\.50|模拟银行/, "the text is gone even while the bus is down");
    h.online(true);
    assert.equal((await h.inbox()).count, 0);
    if (how === "revoked") return;
    // The new pairing is not affected by the withdrawal.
    await h.edge.sync("phone", "new-token", { v: 1, reports: [notice("a", 1, "posted", "付款 12.50 元")] });
    assert.equal((await h.inbox()).count, 1);
  });
}
