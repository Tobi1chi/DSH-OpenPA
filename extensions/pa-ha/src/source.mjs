import { createHash } from "node:crypto";
import { HaError } from "./ha-client.mjs";

const LIGHT = /^light\.[a-z0-9_]+$/;
const HISTORY_LIMIT = 64;
const SEEN_LIMIT = 512;
const CHANGE_LOG_LIMIT = 128;

function hashId(text) {
  return createHash("sha256").update(text).digest("hex").slice(0, 24);
}

function isoTime(value, fallback) {
  if (typeof value === "string") {
    const ms = Date.parse(value);
    if (Number.isFinite(ms)) return new Date(ms).toISOString();
  }
  return fallback;
}

function sanitizeText(value, max = 80) {
  let out = "";
  for (const char of String(value ?? "")) {
    const code = char.codePointAt(0) ?? 0;
    out += code < 32 || code === 127 ? " " : char;
  }
  return out.slice(0, max);
}

function stateLabel(state) {
  const value = String(state ?? "").trim();
  if (value === "on") return "已开";
  if (value === "off") return "已关";
  if (value === "unavailable") return "不可用";
  if (value === "unknown") return "未知";
  return `状态变为 ${sanitizeText(value)}`;
}

function messageText(data) {
  if (typeof data === "string") return Promise.resolve(data);
  if (data instanceof ArrayBuffer) return Promise.resolve(Buffer.from(data).toString("utf8"));
  if (ArrayBuffer.isView(data)) return Promise.resolve(Buffer.from(data.buffer, data.byteOffset, data.byteLength).toString("utf8"));
  if (typeof data?.text === "function") return data.text();
  return Promise.resolve(String(data));
}

function abortError(signal) {
  return signal?.reason instanceof Error ? signal.reason : new HaError("aborted", "操作已取消。");
}

function delayWithSignal(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(abortError(signal));
    const timer = setTimeout(() => { cleanup(); resolve(); }, ms);
    const onAbort = () => { cleanup(); reject(abortError(signal)); };
    const cleanup = () => { clearTimeout(timer); signal?.removeEventListener("abort", onAbort); };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

export function createHaBridge({ config, client, token, wsImpl = globalThis.WebSocket, now = () => Date.now(), warn = () => {}, onServices }) {
  if (typeof wsImpl !== "function") throw new HaError("config", "当前环境缺少 WebSocket。");
  const observed = new Set(config.entities);
  const controllable = new Set(config.control === "all" ? [] : config.control);
  const states = new Map();
  const history = new Map();
  const eventLog = [];
  const seenEvents = new Set();
  const seenOrder = [];
  const lastChangeRef = new Map();
  const pendingEvents = [];
  let sink;
  let running = false;
  let stopped = false;
  let lifetime = new AbortController();
  let currentWs;
  let reconnectTimer;
  let retryTimer;
  let wakeDelay;
  let attempt = 0;
  let flushing = false;
  let currentStatus = { status: "reconnecting", detail: "正在连接 Home Assistant。" };

  function setStatus(next) {
    if (stopped) return;
    if (currentStatus.status === next.status && currentStatus.detail === next.detail) return;
    currentStatus = next;
    try { sink?.state(next); } catch { /* gateway handles its own state */ }
  }

  function rememberSeen(id) {
    seenEvents.add(id);
    seenOrder.push(id);
    while (seenOrder.length > SEEN_LIMIT) {
      const old = seenOrder.shift();
      seenEvents.delete(old);
    }
  }

  function rememberHistory(ref, item) {
    history.set(ref, item);
    while (history.size > HISTORY_LIMIT) history.delete(history.keys().next().value);
  }

  function makeItem(entityId, state, lastChanged, lastUpdated, observedAt, ref, kind) {
    const snapshot = states.get(entityId);
    const friendly = snapshot?.attributes?.friendly_name;
    const text = `${entityId} ${stateLabel(state)}`;
    return {
      ref, at: observedAt, kind: kind ?? entityId.split(".")[0],
      ...(friendly ? { title: friendly } : {}),
      text,
      meta: {
        entity_id: entityId, state, on: state === "on",
        available: snapshot?.available !== false, removed: snapshot?.removed === true,
        last_changed: lastChanged, last_updated: lastUpdated, observed_at: observedAt,
        ...(friendly ? { friendly_name: friendly } : {}),
      },
    };
  }

  function summaryFor(entityId, state) {
    const friendly = states.get(entityId)?.attributes?.friendly_name;
    const label = stateLabel(state);
    return friendly ? `${entityId}（${friendly}）${label}` : `${entityId} ${label}`;
  }

  function queueEvent(event, item) {
    if (stopped || lifetime.signal.aborted) return;
    pendingEvents.push({ event, item });
    void flushPending();
  }

  function schedulePendingRetry() {
    if (stopped || retryTimer) return;
    retryTimer = setTimeout(() => {
      retryTimer = undefined;
      void flushPending();
    }, Math.max(100, config.reconnect.minDelayMs));
    retryTimer.unref?.();
  }

  async function flushPending() {
    if (flushing || stopped || !sink) return;
    flushing = true;
    try {
      while (!stopped && sink && pendingEvents.length) {
        const entry = pendingEvents[0];
        try {
          await sink.event(entry.event);
          pendingEvents.shift();
        } catch {
          schedulePendingRetry();
          return;
        }
      }
    } finally {
      flushing = false;
    }
  }

  function applyRawState(raw, { fallbackAt } = {}) {
    if (stopped || lifetime.signal.aborted) return { changed: false, stopped: true };
    if (!raw || typeof raw !== "object" || typeof raw.entity_id !== "string") return { changed: false };
    const entityId = raw.entity_id;
    if (!observed.has(entityId)) return { changed: false };
    if (typeof raw.state !== "string" && typeof raw.state !== "number") return { changed: false };
    const state = String(raw.state);
    const observedAt = new Date(now()).toISOString();
    const lastChanged = isoTime(raw.last_changed, isoTime(fallbackAt, observedAt));
    const lastUpdated = isoTime(raw.last_updated, lastChanged);
    const existing = states.get(entityId);
    if (existing && Date.parse(lastChanged) < Date.parse(existing.last_changed)) {
      return { changed: false, stale: true, ref: `ha:${entityId}` };
    }
    const attributes = {};
    if (raw.attributes && typeof raw.attributes === "object" && typeof raw.attributes.friendly_name === "string")
      attributes.friendly_name = raw.attributes.friendly_name.slice(0, 160);
    const snapshot = {
      entity_id: entityId, state, attributes,
      last_changed: lastChanged, last_updated: lastUpdated, observed_at: observedAt,
      removed: false, available: state !== "unavailable" && state !== "unknown",
    };
    states.set(entityId, snapshot);
    if (!existing) return { changed: false, baseline: true, ref: `ha:${entityId}` };
    if (existing.state === state) return { changed: false, ref: lastChangeRef.get(entityId) ?? `ha:${entityId}` };

    const eventId = hashId(`${entityId}\0${state}\0${lastChanged}`);
    const itemRef = `ha:event:${entityId}:${eventId}`;
    if (seenEvents.has(eventId)) return { changed: false, ref: itemRef };
    rememberSeen(eventId);
    lastChangeRef.set(entityId, itemRef);
    const item = makeItem(entityId, state, lastChanged, lastUpdated, observedAt, itemRef);
    rememberHistory(itemRef, item);
    eventLog.push({ at: observedAt, item });
    while (eventLog.length > CHANGE_LOG_LIMIT) eventLog.shift();
    const event = {
      id: eventId, kind: "changed", at: lastChanged,
      summary: summaryFor(entityId, state),
      refs: [itemRef],
      data: { entity_id: entityId, on: state === "on", state },
    };
    queueEvent(event, item);
    return { changed: true, eventId, ref: itemRef, item };
  }

  function applyRemoval(entityId, { fallbackAt, authoritative = false } = {}) {
    if (stopped || lifetime.signal.aborted) return { changed: false, stopped: true };
    if (!observed.has(entityId)) return { changed: false };
    const observedAt = new Date(now()).toISOString();
    let detectedAt = isoTime(fallbackAt, observedAt);
    const existing = states.get(entityId);
    if (existing && authoritative) {
      detectedAt = new Date(Math.max(Date.parse(detectedAt), Date.parse(existing.last_changed) + 1)).toISOString();
    }
    if (!existing) {
      states.set(entityId, {
        entity_id: entityId, state: "unavailable", attributes: {},
        last_changed: detectedAt, last_updated: detectedAt, observed_at: observedAt,
        removed: true, available: false,
      });
      return { changed: false, baseline: true, ref: `ha:${entityId}` };
    }
    if (existing.state === "unavailable" && existing.removed) {
      return { changed: false, ref: lastChangeRef.get(entityId) ?? `ha:${entityId}` };
    }
    if (!authoritative && Date.parse(detectedAt) < Date.parse(existing.last_changed)) {
      return { changed: false, stale: true, ref: `ha:${entityId}` };
    }
    if (existing.state === "unavailable") {
      states.set(entityId, {
        ...existing, attributes: {}, removed: true, available: false,
        observed_at: observedAt,
      });
      return { changed: false, ref: lastChangeRef.get(entityId) ?? `ha:${entityId}` };
    }
    const snapshot = {
      entity_id: entityId, state: "unavailable", attributes: {},
      last_changed: detectedAt, last_updated: detectedAt, observed_at: observedAt,
      removed: true, available: false,
    };
    states.set(entityId, snapshot);
    const eventId = hashId(`${entityId}\0unavailable\0${detectedAt}`);
    const itemRef = `ha:event:${entityId}:${eventId}`;
    if (seenEvents.has(eventId)) return { changed: false, ref: itemRef };
    rememberSeen(eventId);
    lastChangeRef.set(entityId, itemRef);
    const item = makeItem(entityId, "unavailable", detectedAt, detectedAt, observedAt, itemRef);
    rememberHistory(itemRef, item);
    eventLog.push({ at: observedAt, item });
    while (eventLog.length > CHANGE_LOG_LIMIT) eventLog.shift();
    const event = {
      id: eventId, kind: "changed", at: detectedAt,
      summary: summaryFor(entityId, "unavailable"),
      refs: [itemRef],
      data: { entity_id: entityId, on: false, state: "unavailable" },
    };
    queueEvent(event, item);
    return { changed: true, eventId, ref: itemRef, item };
  }

  function currentItem(entityId) {
    const snapshot = states.get(entityId);
    if (!snapshot) return undefined;
    return makeItem(entityId, snapshot.state, snapshot.last_changed, snapshot.last_updated,
      snapshot.observed_at, `ha:${entityId}`);
  }

  const source = {
    id: "ha",
    label: "Home Assistant",
    capabilities: {
      push: true, days: false, search: false, read: true,
      events: ["changed"], observations: ["entities"],
    },
    start(receiver) {
      if (running) return;
      if (stopped) lifetime = new AbortController();
      sink = receiver;
      stopped = false;
      running = true;
      attempt = 0;
      currentStatus = { status: "reconnecting", detail: "正在连接 Home Assistant。" };
      try { sink.state(currentStatus); } catch { /* ignore */ }
      void runLoop().catch(error => {
        if (stopped) return;
        const detail = error instanceof HaError && error.code === "auth"
          ? error.message : "Home Assistant 连接失败，请检查配置。";
        setStatus({ status: error instanceof HaError && error.code === "auth" ? "failed" : "reconnecting", detail });
        if (error instanceof HaError && error.code === "auth") return;
        scheduleReconnect();
      });
    },
    async stop() {
      if (stopped && !running) return;
      stopped = true;
      running = false;
      lifetime.abort(new HaError("stopped", "Home Assistant 插件已停止。"));
      clearTimeout(reconnectTimer); reconnectTimer = undefined;
      clearTimeout(retryTimer); retryTimer = undefined;
      if (wakeDelay) { const wake = wakeDelay; wakeDelay = undefined; wake(); }
      closeCurrent();
      pendingEvents.length = 0;
      sink = undefined;
    },
    observe(since) {
      if (!states.size) return undefined;
      const snapshots = [...states.values()].sort((a, b) => a.entity_id.localeCompare(b.entity_id));
      const at = snapshots.map(item => item.observed_at).sort().at(-1);
      const state = {
        entities: Object.fromEntries(snapshots.map(item => [item.entity_id, {
          entity_id: item.entity_id, state: item.state, on: item.state === "on",
          available: item.available !== false, removed: item.removed === true,
          last_changed: item.last_changed, last_updated: item.last_updated,
        }])),
      };
      const result = { at, state };
      if (since) {
        const from = Date.parse(since);
        if (Number.isFinite(from)) {
          const matched = eventLog.filter(entry => Date.parse(entry.at) >= from);
          if (matched.length) result.changes = [{ event: "changed", count: matched.length, latest: matched.at(-1).item }];
        }
      }
      return result;
    },
    read(ref) {
      if (typeof ref !== "string") return [];
      if (ref.startsWith("ha:")) {
        const entityId = ref.slice(3);
        if (observed.has(entityId)) {
          const item = currentItem(entityId);
          if (item) return [item];
        }
      }
      const hit = history.get(ref);
      return hit ? [hit] : [];
    },
  };

  function closeCurrent() {
    const ws = currentWs;
    currentWs = undefined;
    if (!ws) return;
    try { ws.close(); } catch { /* ignore */ }
  }

  function backoffDelay() {
    const base = config.reconnect.minDelayMs * 2 ** Math.min(attempt, 10);
    attempt += 1;
    return Math.min(config.reconnect.maxDelayMs, base);
  }

  function wait(ms) {
    return new Promise(resolve => {
      if (stopped) return resolve();
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        reconnectTimer = undefined;
        wakeDelay = undefined;
        resolve();
      };
      wakeDelay = finish;
      reconnectTimer = setTimeout(finish, ms);
      reconnectTimer.unref?.();
    });
  }

  function scheduleReconnect() {
    if (stopped) return;
    void (async () => {
      await wait(backoffDelay());
      if (!stopped) void runLoop().catch(() => {});
    })();
  }

  async function syncStates() {
    const signal = lifetime.signal;
    const results = await Promise.all([...observed].map(async entityId => {
      const raw = await client.getState(entityId, { signal });
      return [entityId, raw];
    }));
    if (stopped || signal.aborted) return;
    const detectedAt = new Date(now()).toISOString();
    for (const [entityId, raw] of results) {
      if (raw) applyRawState(raw, { fallbackAt: detectedAt });
      else applyRemoval(entityId, { fallbackAt: detectedAt, authoritative: true });
    }
  }

  async function openConnection() {
    const life = lifetime;
    const ws = new wsImpl(client.wsUrl);
    currentWs = ws;
    let closedResolve;
    const closed = new Promise(resolve => { closedResolve = resolve; });
    let authResolve, authReject, authSettled = false;
    const auth = new Promise((resolve, reject) => { authResolve = resolve; authReject = reject; });
    auth.catch(() => {});
    let subResolve, subReject, subSettled = false;
    const subscribed = new Promise((resolve, reject) => { subResolve = resolve; subReject = reject; });
    subscribed.catch(() => {});
    let subscriptionId;
    let closing = false;
    let nextId = 2;
    let catalogTimer;
    let reading = false;
    let again = false;
    let gone = false;
    const replies = new Map();
    // The first id belongs to the state subscription below.
    const ask = message => withTimeout(new Promise((resolve, reject) => {
      const id = nextId++;
      replies.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, ...message }));
    }), "读取 Home Assistant 服务列表超时。");
    const live = () => !gone && !closing && !stopped && !life.signal.aborted;
    const dropCatalog = () => {
      gone = true;
      clearTimeout(catalogTimer);
      for (const { reject } of replies.values()) reject(new HaError("network", "Home Assistant 连接已关闭。"));
      replies.clear();
    };

    // Services come and go in bursts while integrations load. One pending
    // refresh covers them all, and a failed one keeps the current commands.
    // Reads never overlap, or a slow older list could replace a newer one.
    function refreshServices(delay) {
      if (reading) again = true;
      if (catalogTimer || reading || !live()) return;
      catalogTimer = setTimeout(async () => {
        catalogTimer = undefined;
        reading = true;
        again = false;
        try {
          const [services, texts] = await Promise.all([
            ask({ type: "get_services" }),
            ask({ type: "frontend/get_translations", language: "zh-Hans", category: "services" }).catch(() => undefined),
          ]);
          if (live()) await onServices(services, texts?.resources);
        } catch (error) {
          if (live()) warn(`Home Assistant 服务列表未更新：${error instanceof HaError ? error.message : "处理失败。"}`);
        }
        reading = false;
        if (again) refreshServices(1_000);
      }, delay);
      catalogTimer.unref?.();
    }

    const failPending = error => {
      if (!authSettled) { authSettled = true; authReject(error); }
      if (!subSettled && subscriptionId !== undefined) { subSettled = true; subReject(error); }
    };

    ws.addEventListener("message", async rawEvent => {
      let text;
      try { text = await messageText(rawEvent.data); }
      catch { return; }
      let msg;
      try { msg = JSON.parse(text); }
      catch { return; }
      if (!msg || typeof msg !== "object") return;
      if (msg.type === "auth_required") {
        try { ws.send(JSON.stringify({ type: "auth", access_token: token })); }
        catch { failPending(new HaError("network", "无法向 Home Assistant 发送认证信息。")); }
      } else if (msg.type === "auth_ok") {
        if (!authSettled) { authSettled = true; authResolve(); }
      } else if (msg.type === "auth_invalid") {
        failPending(new HaError("auth", "Home Assistant 认证失败，请检查访问令牌。"));
      } else if (msg.type === "result" && msg.id === subscriptionId) {
        if (!subSettled) {
          subSettled = true;
          if (msg.success) subResolve();
          else subReject(new HaError("protocol", "Home Assistant 拒绝订阅状态变化。"));
        }
      } else if (msg.type === "result" && replies.has(msg.id)) {
        const { resolve, reject } = replies.get(msg.id);
        replies.delete(msg.id);
        if (msg.success) resolve(msg.result);
        else reject(new HaError("protocol", "Home Assistant 拒绝了服务列表请求。"));
      } else if (msg.type === "event" && ["service_registered", "service_removed"].includes(msg.event?.event_type)) {
        refreshServices(1_000);
      } else if (msg.type === "event" && msg.event?.event_type === "state_changed") {
        const data = msg.event.data;
        if (data && typeof data.entity_id === "string") {
          if (data.new_state) applyRawState(data.new_state, { fallbackAt: msg.event.time_fired });
          else applyRemoval(data.entity_id, { fallbackAt: msg.event.time_fired });
        }
      }
    });
    ws.addEventListener("close", () => {
      dropCatalog();
      closedResolve();
      if (!closing) failPending(new HaError("network", "Home Assistant 连接已关闭。"));
    });
    ws.addEventListener("error", () => {
      if (!authSettled) failPending(new HaError("network", "无法连接 Home Assistant，请检查地址和网络。"));
    });
    ws.addEventListener("open", () => {
      if (stopped || life.signal.aborted) {
        closing = true;
        try { ws.close(); } catch { /* ignore */ }
      }
    });

    function withTimeout(promise, message) {
      return new Promise((resolve, reject) => {
        let settled = false;
        const finish = (fn, value) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          life.signal.removeEventListener("abort", onAbort);
          fn(value);
        };
        const timer = setTimeout(() => finish(reject, new HaError("network", message)), config.requestTimeoutMs);
        timer.unref?.();
        const onAbort = () => finish(reject, abortError(life.signal));
        if (life.signal.aborted) onAbort();
        else life.signal.addEventListener("abort", onAbort, { once: true });
        promise.then(value => finish(resolve, value), error => finish(reject, error));
      });
    }

    try {
      await withTimeout(auth, "连接 Home Assistant 超时。");
      subscriptionId = 1;
      try { ws.send(JSON.stringify({ id: subscriptionId, type: "subscribe_events", event_type: "state_changed" })); }
      catch { throw new HaError("network", "无法向 Home Assistant 发送订阅请求。"); }
      await withTimeout(subscribed, "订阅 Home Assistant 状态变化超时。");
      await syncStates();
      if (onServices) {
        for (const event_type of ["service_registered", "service_removed"])
          ask({ type: "subscribe_events", event_type }).catch(error => { if (live()) warn(`Home Assistant 服务增减不会自动更新：${error.message}`); });
        refreshServices(0);
      }
    } catch (error) {
      closing = true;
      dropCatalog();
      try { ws.close(); } catch { /* ignore */ }
      throw error;
    }
    return {
      ws,
      closed,
      close() { closing = true; dropCatalog(); try { ws.close(); } catch { /* ignore */ } },
    };
  }

  async function runLoop() {
    while (!stopped) {
      try {
        setStatus({ status: "reconnecting", detail: attempt === 0 ? "正在连接 Home Assistant。" : "正在重连 Home Assistant。" });
        const connection = await openConnection();
        if (stopped) { connection.close(); break; }
        attempt = 0;
        setStatus({ status: "connected" });
        await connection.closed;
        if (stopped) break;
        if (currentWs === connection.ws) currentWs = undefined;
        setStatus({ status: "reconnecting", detail: "连接已断开，正在重连。" });
      } catch (error) {
        if (stopped) break;
        const failure = error instanceof HaError ? error : new HaError("protocol", "Home Assistant 连接失败。");
        if (currentWs) { closeCurrent(); }
        if (failure.code === "auth") {
          setStatus({ status: "failed", detail: failure.message });
          return;
        }
        setStatus({ status: "reconnecting", detail: "无法连接 Home Assistant，稍后重试。" });
        try { warn(`Home Assistant 连接失败：${failure.message}`); } catch { /* ignore */ }
      }
      if (stopped) break;
      await wait(backoffDelay());
    }
  }

  async function controlLight({ entityId, on, signal }) {
    if (typeof on !== "boolean") throw new HaError("invalid", "on 必须为布尔值。");
    if (!controllable.has(entityId) || !LIGHT.test(entityId))
      throw new HaError("forbidden", "该灯不在允许控制列表中。");
    const operationSignal = signal ? AbortSignal.any([lifetime.signal, signal]) : lifetime.signal;
    const guard = () => {
      if (signal?.aborted) throw abortError(signal);
      if (stopped || operationSignal.aborted) throw abortError(operationSignal);
    };
    guard();
    const target = on ? "on" : "off";
    const current = await client.getState(entityId, { signal: operationSignal });
    guard();
    if (!current) {
      applyRemoval(entityId, { fallbackAt: new Date(now()).toISOString(), authoritative: true });
      guard();
      throw new HaError("not_found", `Home Assistant 中找不到实体 ${entityId}。`);
    }
    applyRawState(current, { fallbackAt: new Date(now()).toISOString() });
    guard();
    if (String(current.state).trim().toLowerCase() === target) {
      return {
        changed: false, entity_id: entityId, on: target === "on", state: target,
        confirmed: true, ref: `ha:${entityId}`,
      };
    }
    await client.callLightService(on ? "turn_on" : "turn_off", entityId, { signal: operationSignal });
    guard();
    const deadline = now() + config.confirmTimeoutMs;
    let observed = null;
    for (;;) {
      guard();
      observed = await client.getState(entityId, { signal: operationSignal });
      guard();
      if (observed && String(observed.state).trim().toLowerCase() === target) break;
      if (now() >= deadline) {
        throw new HaError("readback",
          `已发送${on ? "开灯" : "关灯"}指令，但回读确认超时：${entityId} 当前状态为 ${sanitizeText(observed?.state ?? "未知")}（期望 ${target}）。`);
      }
      await delayWithSignal(config.confirmPollMs, operationSignal);
    }
    guard();
    const applied = applyRawState(observed, { fallbackAt: new Date(now()).toISOString() });
    guard();
    const lastChanged = isoTime(observed.last_changed, new Date(now()).toISOString());
    const eventId = hashId(`${entityId}\0${target}\0${lastChanged}`);
    const eventRef = `ha:event:${entityId}:${eventId}`;
    const ref = history.has(eventRef) ? eventRef : (applied.ref?.startsWith("ha:event:") ? applied.ref : `ha:${entityId}`);
    return {
      changed: true, entity_id: entityId, on: target === "on", state: target,
      confirmed: true, ref,
    };
  }

  return {
    source,
    controlLight,
    start: source.start,
    stop: source.stop,
    get status() { return currentStatus; },
    get connected() { return currentStatus.status === "connected"; },
    get states() { return new Map([...states].map(([id, value]) => [id, { ...value }])); },
  };
}
