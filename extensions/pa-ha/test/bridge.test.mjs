import assert from "node:assert/strict";
import { test } from "node:test";
import { parseHaConfig } from "../src/config.mjs";
import { createHaClient } from "../src/ha-client.mjs";
import { createHaBridge } from "../src/source.mjs";
import { startFakeHa } from "./support/fake-ha.mjs";

function configFor(server, overrides = {}) {
  return parseHaConfig({
    url: server.url,
    entities: ["light.study", "sensor.temp"],
    control: ["light.study"],
    confirmTimeoutMs: 250,
    confirmPollMs: 10,
    requestTimeoutMs: 1000,
    reconnect: { minDelayMs: 20, maxDelayMs: 80 },
    ...overrides,
  });
}

function makeSink() {
  return {
    events: [], statuses: [], emitted: [],
    state(value) { this.statuses.push(value); },
    async event(value) { this.events.push(value); },
  };
}

async function waitFor(predicate, timeout = 4000) {
  const deadline = Date.now() + timeout;
  for (;;) {
    if (predicate()) return true;
    if (Date.now() >= deadline) return false;
    await new Promise(resolve => setTimeout(resolve, 15));
  }
}

function setup(server, overrides = {}) {
  const config = configFor(server, overrides);
  const client = createHaClient({ url: config.url, token: server.token, timeoutMs: config.requestTimeoutMs });
  const bridge = createHaBridge({ config, client, token: server.token });
  return { config, client, bridge };
}

test("a service added during a slow read is not lost to the older list", async t => {
  // Only the first translation reply is slow, longer than the event debounce.
  const server = await startFakeHa({ services: { light: { turn_on: {} } }, slowTranslations: 1500 });
  t.after(() => server.close());
  const config = configFor(server, { control: "all", requestTimeoutMs: 3000 });
  const lists = [];
  const bridge = createHaBridge({ config, token: server.token, onServices: services => { lists.push(Object.keys(services)); },
    client: createHaClient({ url: config.url, token: server.token }) });
  t.after(() => bridge.stop());
  bridge.start(makeSink());
  assert.ok(await waitFor(() => server.wsMessages.some(message => message.type === "get_services")));
  server.addService("fan", "toggle", {});
  assert.ok(await waitFor(() => lists.length === 2));
  await new Promise(resolve => setTimeout(resolve, 100));
  assert.deepEqual(lists, [["light"], ["light", "fan"]]);
});

test("source observes state, emits one stable event per real change, and reads refs", async t => {
  const server = await startFakeHa();
  t.after(() => server.close());
  const { bridge } = setup(server);
  const sink = makeSink();
  t.after(() => bridge.stop());
  bridge.start(sink);
  assert.ok(await waitFor(() => bridge.connected && bridge.states.size === 2), "not connected");
  assert.equal(sink.events.length, 0, "baseline must not emit events");
  assert.equal(bridge.source.capabilities.events[0], "changed");
  assert.equal(bridge.source.capabilities.push, true);
  assert.equal(bridge.source.capabilities.read, true);
  assert.equal(bridge.source.capabilities.search, false);

  const current = bridge.source.read("ha:light.study");
  assert.equal(current.length, 1);
  assert.match(current[0].text, /已关/);
  assert.equal(current[0].meta.on, false);
  assert.equal(current[0].meta.entity_id, "light.study");
  assert.equal(bridge.source.read("ha:light.other").length, 0);
  assert.equal(bridge.source.read("ha:event:missing").length, 0);
  const observed = bridge.source.observe();
  assert.equal(observed.state.entities["light.study"].on, false);
  assert.equal(observed.state.entities["sensor.temp"].state, "21.5");

  const before = new Date().toISOString();
  await new Promise(resolve => setTimeout(resolve, 5));
  server.setState("light.study", "on");
  assert.ok(await waitFor(() => sink.events.length === 1), "no change event");
  const event = sink.events[0];
  assert.equal(event.kind, "changed");
  assert.match(event.id, /^[a-f0-9]{24}$/);
  assert.match(event.at, /^\d{4}-\d{2}-\d{2}T/);
  assert.deepEqual(event.data, { entity_id: "light.study", on: true, state: "on" });
  assert.match(event.summary, /light\.study/);
  assert.equal(event.refs.length, 1);
  assert.match(event.refs[0], /^ha:event:light\.study:/);

  server.broadcastCurrent("light.study");
  await new Promise(resolve => setTimeout(resolve, 80));
  assert.equal(sink.events.length, 1, "duplicate delivery must not emit twice");

  const item = bridge.source.read(event.refs[0]);
  assert.equal(item.length, 1);
  assert.match(item[0].text, /已开/);
  assert.equal(item[0].meta.on, true);
  assert.match(bridge.source.read("ha:light.study")[0].text, /已开/);
  const changes = bridge.source.observe(before);
  assert.equal(changes.changes[0].event, "changed");
  assert.equal(changes.changes[0].count, 1);
  assert.equal(changes.changes[0].latest.ref, event.refs[0]);

  server.setState("light.other", "on");
  await new Promise(resolve => setTimeout(resolve, 80));
  assert.equal(sink.events.length, 1, "unobserved entities must not emit");

  const unchanged = await bridge.controlLight({ entityId: "light.study", on: true });
  assert.equal(unchanged.changed, false);
  assert.equal(unchanged.confirmed, true);
  assert.equal(unchanged.ref, "ha:light.study");
  assert.equal(server.serviceCalls.length, 0, "already-on light should skip service call");

  const off = await bridge.controlLight({ entityId: "light.study", on: false });
  assert.equal(off.changed, true);
  assert.equal(off.confirmed, true);
  assert.equal(off.state, "off");
  assert.match(off.ref, /^ha:event:light\.study:/);
  assert.equal(server.serviceCalls.length, 1);
  assert.ok(await waitFor(() => sink.events.length === 2), "control change event missing");
  assert.deepEqual(sink.events[1].data, { entity_id: "light.study", on: false, state: "off" });
  const again = await bridge.controlLight({ entityId: "light.study", on: false });
  assert.equal(again.changed, false);
  assert.equal(server.serviceCalls.length, 1, "repeat state must not call service again");
  await new Promise(resolve => setTimeout(resolve, 80));
  assert.equal(sink.events.length, 2, "repeat must not emit duplicate event");

  await assert.rejects(bridge.controlLight({ entityId: "light.other", on: true }), /允许控制/);
  await assert.rejects(bridge.controlLight({ entityId: "light.study", on: "yes" }), /布尔值/);
  assert.equal(server.serviceCalls.length, 1);
});

test("reconnect resyncs missed state once and redelivery is deduplicated", async t => {
  const server = await startFakeHa();
  t.after(() => server.close());
  const { bridge } = setup(server);
  const sink = makeSink();
  t.after(() => bridge.stop());
  bridge.start(sink);
  assert.ok(await waitFor(() => bridge.connected && bridge.states.size === 2));
  const initialConnections = server.wsTotalConnections;

  // Change occurs without a live event notification, then the socket drops.
  server.setState("light.study", "on", { broadcast: false });
  server.dropConnections();
  assert.ok(await waitFor(() => sink.events.length === 1), "missed change not recovered after reconnect");
  assert.ok(server.wsTotalConnections > initialConnections, "did not reconnect");
  assert.ok(await waitFor(() => server.readyConnections() >= 1));
  assert.equal(sink.events[0].data.state, "on");
  assert.ok(sink.statuses.some(value => value.status === "reconnecting"));
  assert.equal(bridge.connected, true);

  // HA redelivers the same state_changed event after resubscription.
  server.broadcastCurrent("light.study");
  await new Promise(resolve => setTimeout(resolve, 100));
  assert.equal(sink.events.length, 1, "redelivered state must not duplicate event");

  // Reconnect without any change keeps the event count stable.
  server.dropConnections();
  assert.ok(await waitFor(() => server.readyConnections() >= 1 && bridge.connected));
  await new Promise(resolve => setTimeout(resolve, 100));
  assert.equal(sink.events.length, 1, "plain reconnect must not emit");

  // A second missed change while offline is recovered as a new event.
  server.setState("light.study", "off", { broadcast: false });
  server.dropConnections();
  assert.ok(await waitFor(() => sink.events.length === 2), "second missed change not recovered");
  assert.equal(sink.events[1].data.on, false);
  assert.notEqual(sink.events[1].id, sink.events[0].id);
});

test("control failures report clear errors and readback timeout is confirmed", async t => {
  const server = await startFakeHa();
  t.after(() => server.close());
  const { bridge } = setup(server);
  const sink = makeSink();
  t.after(() => bridge.stop());
  bridge.start(sink);
  assert.ok(await waitFor(() => bridge.connected && bridge.states.size === 2));

  server.failNextServiceStatus = 500;
  await assert.rejects(bridge.controlLight({ entityId: "light.study", on: true }), /HTTP 500/);
  assert.equal(bridge.states.get("light.study").state, "off");
  assert.equal(sink.events.length, 0);

  server.ignoreNextService = true;
  await assert.rejects(bridge.controlLight({ entityId: "light.study", on: true }), /回读确认超时/);
  assert.equal(server.state("light.study").state, "off");
  assert.equal(sink.events.length, 0);

  const ok = await bridge.controlLight({ entityId: "light.study", on: true });
  assert.equal(ok.changed, true);
  assert.equal(ok.confirmed, true);
  assert.equal(ok.on, true);
  assert.equal(server.state("light.study").state, "on");
  assert.ok(await waitFor(() => sink.events.length === 1));
});

test("auth failure is surfaced without leaking the token and does not retry forever", async t => {
  const server = await startFakeHa({ rejectAuth: true });
  t.after(() => server.close());
  const secret = "wrong-secret-token-value";
  const config = configFor(server);
  const client = createHaClient({ url: config.url, token: secret, timeoutMs: config.requestTimeoutMs });
  const bridge = createHaBridge({ config, client, token: secret });
  const sink = makeSink();
  t.after(() => bridge.stop());
  bridge.start(sink);
  assert.ok(await waitFor(() => bridge.status.status === "failed"), "auth failure not surfaced");
  assert.match(bridge.status.detail, /认证失败/);
  assert.ok(!JSON.stringify(sink.statuses).includes(secret));
  await new Promise(resolve => setTimeout(resolve, 120));
  assert.equal(server.authAttempts, 1, "auth failure should not cause a reconnect storm");
  const callsBefore = server.restRequests.length;
  await new Promise(resolve => setTimeout(resolve, 80));
  assert.equal(server.restRequests.length, callsBefore);
});

test("stop closes the socket and cancels reconnection timers", async t => {
  const server = await startFakeHa();
  t.after(() => server.close());
  const { bridge } = setup(server);
  const sink = makeSink();
  bridge.start(sink);
  assert.ok(await waitFor(() => bridge.connected && bridge.states.size === 2));
  const total = server.wsTotalConnections;
  await bridge.stop();
  assert.ok(await waitFor(() => server.readyConnections() === 0), "socket not closed on stop");
  await new Promise(resolve => setTimeout(resolve, 150));
  assert.equal(server.wsTotalConnections, total, "reconnected after stop");
  assert.equal(bridge.source.observe() !== undefined, true, "cache remains readable locally");
  bridge.start(sink);
  assert.ok(await waitFor(() => bridge.connected), "restart failed");
  await bridge.stop();
});

test("unload while the pre-control state query is pending cancels control and sends no service call", async t => {
  const server = await startFakeHa();
  t.after(() => server.close());
  const { bridge } = setup(server);
  const sink = makeSink();
  t.after(() => bridge.stop());
  bridge.start(sink);
  assert.ok(await waitFor(() => bridge.connected && bridge.states.size === 2));

  const gate = server.holdNextStateGet();
  const pending = bridge.controlLight({ entityId: "light.study", on: true })
    .then(value => ({ ok: true, value }), error => ({ ok: false, error }));
  await gate.started;
  await bridge.stop();
  gate.release();
  const outcome = await pending;
  assert.equal(outcome.ok, false, "old control reported success after unload");
  assert.match(outcome.error.message, /已停止|取消/);
  assert.equal(server.serviceCalls.length, 0, "service was sent after unload completed");
  assert.equal(server.state("light.study").state, "off");
  assert.equal(sink.events.length, 0);
});

test("caller cancellation and unload during readback never report success", async t => {
  const server = await startFakeHa();
  t.after(() => server.close());
  const { bridge } = setup(server);
  const sink = makeSink();
  t.after(() => bridge.stop());
  bridge.start(sink);
  assert.ok(await waitFor(() => bridge.connected && bridge.states.size === 2));

  const cancelledGate = server.holdNextStateGet();
  const controller = new AbortController();
  const cancelled = bridge.controlLight({ entityId: "light.study", on: true, signal: controller.signal })
    .then(value => ({ ok: true, value }), error => ({ ok: false, error }));
  await cancelledGate.started;
  controller.abort(new Error("用户取消"));
  cancelledGate.release();
  const cancelledOutcome = await cancelled;
  assert.equal(cancelledOutcome.ok, false, "cancelled command reported success");
  assert.match(cancelledOutcome.error.message, /用户取消|取消/);
  assert.equal(server.serviceCalls.length, 0, "cancelled pre-check still sent service call");
  assert.equal(server.state("light.study").state, "off");

  const preGate = server.holdNextStateGet();
  const readbackGate = server.holdNextStateGet();
  const unloading = bridge.controlLight({ entityId: "light.study", on: true })
    .then(value => ({ ok: true, value }), error => ({ ok: false, error }));
  await preGate.started;
  preGate.release();
  await readbackGate.started;
  await bridge.stop();
  readbackGate.release();
  const unloadOutcome = await unloading;
  assert.equal(unloadOutcome.ok, false, "command awaiting readback reported success after unload");
  assert.match(unloadOutcome.error.message, /已停止/);
  assert.equal(server.serviceCalls.length, 1, "service should have been sent only before unload");
  const before = sink.events.length;
  await new Promise(resolve => setTimeout(resolve, 80));
  assert.equal(sink.events.length, before, "event emitted after unload");
});

test("control confirms across a websocket disconnect without duplicate events", async t => {
  const server = await startFakeHa();
  t.after(() => server.close());
  const { bridge } = setup(server);
  const sink = makeSink();
  t.after(() => bridge.stop());
  bridge.start(sink);
  assert.ok(await waitFor(() => bridge.connected && bridge.states.size === 2));

  server.dropConnections();
  const result = await bridge.controlLight({ entityId: "light.study", on: true });
  assert.equal(result.changed, true);
  assert.equal(result.confirmed, true);
  assert.equal(server.serviceCalls.length, 1);
  assert.ok(await waitFor(() => sink.events.length === 1), "control change event missing");
  assert.ok(await waitFor(() => server.readyConnections() >= 1 && bridge.connected), "source did not reconnect");
  server.broadcastCurrent("light.study");
  await new Promise(resolve => setTimeout(resolve, 100));
  assert.equal(sink.events.length, 1, "reconnect or redelivery duplicated control event");
});

test("removed entities become unavailable online and after reconnect, reappear cleanly, and keep old refs", async t => {
  const server = await startFakeHa();
  t.after(() => server.close());
  const { bridge } = setup(server);
  const sink = makeSink();
  t.after(() => bridge.stop());
  bridge.start(sink);
  assert.ok(await waitFor(() => bridge.connected && bridge.states.size === 2));

  // Build real event history before the entity is removed.
  server.setState("light.study", "on");
  assert.ok(await waitFor(() => sink.events.length === 1));
  const refOn = sink.events[0].refs[0];
  server.setState("light.study", "off");
  assert.ok(await waitFor(() => sink.events.length === 2));
  const refOff = sink.events[1].refs[0];
  assert.match(bridge.source.read("ha:light.study")[0].text, /已关/);

  // Online removal: HA emits state_changed with new_state = null.
  server.removeState("light.study");
  assert.ok(await waitFor(() => sink.events.length === 3), "online removal did not emit change");
  const removal = sink.events[2];
  assert.equal(removal.kind, "changed");
  assert.deepEqual(removal.data, { entity_id: "light.study", on: false, state: "unavailable" });
  assert.match(removal.summary, /不可用/);
  const removalRef = removal.refs[0];
  const current = bridge.source.read("ha:light.study")[0];
  assert.match(current.text, /不可用/);
  assert.equal(current.meta.state, "unavailable");
  assert.equal(current.meta.available, false);
  assert.equal(current.meta.removed, true);
  assert.notEqual(current.meta.state, "off");
  const observed = bridge.source.observe();
  assert.equal(observed.state.entities["light.study"].state, "unavailable");
  assert.equal(observed.state.entities["light.study"].available, false);
  assert.equal(observed.state.entities["light.study"].removed, true);
  assert.equal(observed.state.entities["light.study"].on, false);
  assert.match(bridge.source.read(refOn)[0].text, /已开/);
  assert.match(bridge.source.read(refOff)[0].text, /已关/);

  // Duplicate removal notification must not emit again.
  server.notifyRemoval("light.study");
  await new Promise(resolve => setTimeout(resolve, 100));
  assert.equal(sink.events.length, 3, "duplicate removal notification emitted another event");

  // Reappearing online emits a fresh state event and restores current value.
  server.addState("light.study", "on", { attributes: { friendly_name: "书房灯" } });
  assert.ok(await waitFor(() => sink.events.length === 4), "reappearance did not emit change");
  assert.deepEqual(sink.events[3].data, { entity_id: "light.study", on: true, state: "on" });
  const restored = bridge.source.read("ha:light.study")[0];
  assert.match(restored.text, /已开/);
  assert.equal(restored.meta.state, "on");
  assert.equal(restored.meta.available, true);
  assert.equal(restored.meta.removed, false);
  assert.equal(bridge.source.observe().state.entities["light.study"].state, "on");
  assert.match(bridge.source.read(refOn)[0].text, /已开/);
  assert.match(bridge.source.read(removalRef)[0].text, /不可用/);

  // Offline removal is recovered from REST 404 during reconnect sync.
  server.removeState("light.study", { broadcast: false });
  server.dropConnections();
  assert.ok(await waitFor(() => sink.events.length === 5), "offline removal was not recovered");
  assert.deepEqual(sink.events[4].data, { entity_id: "light.study", on: false, state: "unavailable" });
  assert.match(bridge.source.read("ha:light.study")[0].text, /不可用/);
  assert.equal(bridge.source.observe().state.entities["light.study"].state, "unavailable");
  assert.ok(await waitFor(() => bridge.connected && server.readyConnections() >= 1));
  assert.match(bridge.source.read(refOn)[0].text, /已开/);

  // Another reconnect while still missing must not duplicate the notification.
  server.dropConnections();
  assert.ok(await waitFor(() => bridge.connected && server.readyConnections() >= 1));
  await new Promise(resolve => setTimeout(resolve, 100));
  assert.equal(sink.events.length, 5, "reconnect with entity still missing duplicated removal");

  // Reappearing while offline is recovered by the next sync.
  server.addState("light.study", "off", { attributes: { friendly_name: "书房灯" }, broadcast: false });
  server.dropConnections();
  assert.ok(await waitFor(() => sink.events.length === 6), "offline reappearance was not recovered");
  assert.deepEqual(sink.events[5].data, { entity_id: "light.study", on: false, state: "off" });
  const finalRead = bridge.source.read("ha:light.study")[0];
  assert.match(finalRead.text, /已关/);
  assert.equal(finalRead.meta.state, "off");
  assert.equal(finalRead.meta.removed, false);
  assert.match(bridge.source.read(refOn)[0].text, /已开/);
  assert.match(bridge.source.read(removalRef)[0].text, /不可用/);
});
