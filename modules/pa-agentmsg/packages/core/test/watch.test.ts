import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { createCore } from "../src/index.ts";

function rig(t: TestContext) {
  let now = Date.parse("2026-12-26T01:00:00Z"), id = 0;
  const core = createCore({
    agents: [{ main: true, id: "main", name: "主 PA" }], background: true, dbPath: ":memory:", now: () => now,
    transport: { status: () => "idle", wake() {}, sendUser() {} },
  });
  t.after(() => core.close());
  const { id: rule } = core.watch("main", { source: "mobile-edge", event: "report", target: "fork", task: "看通知",
    filter: { entity: "phone.notifications", event: ["notification.posted", "notification.updated"] } });
  const claim = () => core.scheduler.claim();
  const answer = (action: "ignore" | "failed") => {
    const job = claim() ?? assert.fail("nothing to check");
    core.scheduler.finish(job, job.messages.map(() => ({ action, reason: "测试" })));
    return job.messages.length;
  };
  return {
    core, rule, claim, answer,
    pass(ms: number) { now += ms; },
    async notice(phase: "posted" | "updated", text: string, extra: object = {}, instance = "one", node = "phone") {
      id += 1;
      const ack = await core.publish({ id: "n" + id, source: "pa-sense:mobile-edge", kind: "sense.mobile-edge.report",
        occurredAt: new Date(now).toISOString(), summary: "手机已上报", refs: ["mobile-edge:" + id], trust: "external", asked: false,
        data: { node, entity: "phone.notifications", event: "notification." + phase, instance, revision: id,
          state: { key: "k", app: "org.example", title: "标题", text, at: now, ...extra } } });
      assert.equal(ack.accepted, true);
    },
  };
}

test("notices arriving within one window are judged together, and later ones do not extend it", async t => {
  const r = rig(t);
  await r.notice("posted", "一");
  r.pass(20_000);
  await r.notice("posted", "二", {}, "two");
  assert.equal(r.claim(), undefined);
  r.pass(10_000);
  assert.equal(r.answer("ignore"), 2);
  assert.equal(r.claim(), undefined);
  await r.notice("posted", "三", {}, "three");
  r.pass(29_000);
  assert.equal(r.claim(), undefined, "a new window opens after the first was taken");
  r.pass(1_000);
  assert.equal(r.answer("ignore"), 1);
});

test("an update that says nothing new is stored but not checked, while any changed field is", async t => {
  const r = rig(t);
  await r.notice("posted", "正在连接");
  for (let i = 0; i < 5; i++) { r.pass(1_000); await r.notice("updated", "正在连接"); }
  r.pass(30_000);
  assert.equal(r.answer("ignore"), 1);
  await r.notice("updated", "正在连接");
  await r.notice("updated", "已连接");
  await r.notice("updated", "已连接", { island: "剩余 5 分钟" });
  await r.notice("updated", "正在连接");
  await r.notice("updated", "正在连接", {}, "one", "tablet");
  await r.notice("posted", "正在连接");
  r.pass(30_000);
  assert.equal(r.answer("ignore"), 5, "only the first exact repeat is skipped");
});

test("content whose check failed is judged again when it repeats", async t => {
  const r = rig(t);
  await r.notice("posted", "登机口变更");
  for (let i = 0; i < 4; i++) { r.pass(120_000); assert.equal(r.answer("failed"), 1); }
  r.pass(600_000);
  assert.equal(r.claim(), undefined);
  await r.notice("updated", "登机口变更");
  r.pass(30_000);
  assert.equal(r.answer("ignore"), 1);
});

test("running out of quota holds every rule, keeps the attempt count and tells nobody", async t => {
  const r = rig(t);
  await r.notice("posted", "一");
  for (let i = 0; i < 10; i++) {
    r.pass(900_000);
    const job = r.claim() ?? assert.fail("the held check is tried again");
    assert.equal(job.attempt, 1);
    r.core.scheduler.defer(job, 900_000);
    await r.notice("posted", "后来 " + i, {}, "late" + i);
    r.pass(899_000);
    assert.equal(r.claim(), undefined);
    r.pass(-899_000);
  }
  assert.equal(r.core.take("main", { turn: 1, step: 1, token: true }), null, "Main is not told");
  r.pass(900_000);
  assert.equal(r.answer("ignore"), 11);
});
