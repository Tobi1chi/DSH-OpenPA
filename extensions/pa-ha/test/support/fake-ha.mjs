import { createServer } from "node:http";
import { WebSocketServer } from "ws";

const clone = value => JSON.parse(JSON.stringify(value));

export async function startFakeHa({
  token = "test-token",
  rejectAuth = false,
  serviceFailureStatus = 0,
  failNextServiceStatus = 0,
  ignoreNextService = false,
  services = {},
  translations = {},
  slowTranslations = 0,
  entities = {
    "light.study": { state: "off", attributes: { friendly_name: "书房灯" } },
    "sensor.temp": { state: "21.5", attributes: { friendly_name: "温度" } },
    "light.other": { state: "off", attributes: { friendly_name: "其他灯" } },
  },
} = {}) {
  const states = new Map();
  let clock = Date.now() - 1000;
  const nextTime = () => {
    const now = Date.now();
    const value = Math.max(now, clock + 1);
    clock = value;
    return new Date(value).toISOString();
  };
  const initialAt = nextTime();
  for (const [id, value] of Object.entries(entities)) {
    states.set(id, {
      entity_id: id,
      state: value.state,
      attributes: clone(value.attributes ?? {}),
      last_changed: value.last_changed ?? initialAt,
      last_updated: value.last_updated ?? initialAt,
      context: { id: "initial" },
    });
  }

  const sockets = new Set();
  const catalog = clone(services);
  let holdService;
  function serviceEvent(event_type, domain, service) {
    for (const conn of sockets) {
      const id = conn.events.get(event_type);
      if (id !== undefined && conn.ws.readyState === 1)
        conn.ws.send(JSON.stringify({ id, type: "event", event: { event_type, data: { domain, service } } }));
    }
  }
  const restRequests = [];
  const serviceCalls = [];
  const wsMessages = [];
  let wsTotalConnections = 0;
  let authAttempts = 0;
  let drops = 0;
  const heldStateGets = [];
  const serverState = {
    rejectAuth,
    serviceFailureStatus,
    failNextServiceStatus,
    ignoreNextService,
  };

  function readyConnections() {
    return [...sockets].filter(item => item.authed && item.subscriptionId !== undefined && item.ws.readyState === 1).length;
  }

  function sendStateEvent(conn, previous, next, firedAt) {
    if (!conn.authed || conn.subscriptionId === undefined || conn.ws.readyState !== 1) return;
    const message = {
      id: conn.subscriptionId,
      type: "event",
      event: {
        event_type: "state_changed",
        data: { entity_id: next.entity_id, old_state: previous ? clone(previous) : null, new_state: clone(next) },
        origin: "LOCAL",
        time_fired: firedAt,
        context: clone(next.context),
      },
    };
    conn.ws.send(JSON.stringify(message));
  }

  function broadcast(previous, next, firedAt) {
    for (const conn of sockets) sendStateEvent(conn, previous, next, firedAt);
  }

  function sendRemovalEvent(conn, entityId, previous, firedAt) {
    if (!conn.authed || conn.subscriptionId === undefined || conn.ws.readyState !== 1) return;
    const message = {
      id: conn.subscriptionId,
      type: "event",
      event: {
        event_type: "state_changed",
        data: { entity_id: entityId, old_state: previous ? clone(previous) : null, new_state: null },
        origin: "LOCAL",
        time_fired: firedAt,
        context: { id: `ctx-${firedAt}-removed` },
      },
    };
    conn.ws.send(JSON.stringify(message));
  }

  function broadcastRemoval(entityId, previous, firedAt) {
    for (const conn of sockets) sendRemovalEvent(conn, entityId, previous, firedAt);
  }

  function removeState(entityId, { broadcast: shouldBroadcast = true, firedAt } = {}) {
    const previous = states.get(entityId);
    if (!previous) return null;
    states.delete(entityId);
    const at = firedAt ?? nextTime();
    if (shouldBroadcast) broadcastRemoval(entityId, previous, at);
    return { ...clone(previous), removed_at: at };
  }

  function notifyRemoval(entityId, { firedAt } = {}) {
    const previous = states.get(entityId) ?? null;
    const at = firedAt ?? nextTime();
    broadcastRemoval(entityId, previous, at);
    return { entity_id: entityId, fired_at: at, had_state: !!previous };
  }

  function addState(entityId, state, { attributes = {}, broadcast: shouldBroadcast = true } = {}) {
    const previous = states.get(entityId) ?? null;
    const at = nextTime();
    const next = {
      entity_id: entityId,
      state,
      attributes: clone(attributes),
      last_changed: at,
      last_updated: at,
      context: { id: `ctx-${at}-${state}` },
    };
    states.set(entityId, next);
    if (shouldBroadcast) broadcast(previous, next, at);
    return clone(next);
  }

  function setState(entityId, state, { broadcast: shouldBroadcast = true, attributes, lastChanged } = {}) {
    const previous = states.get(entityId);
    if (!previous) throw new Error(`unknown fake entity ${entityId}`);
    const at = lastChanged ?? nextTime();
    const next = {
      ...clone(previous),
      state,
      attributes: attributes === undefined ? clone(previous.attributes) : clone(attributes),
      last_changed: at,
      last_updated: at,
      context: { id: `ctx-${at}-${state}` },
    };
    states.set(entityId, next);
    if (shouldBroadcast) broadcast(previous, next, at);
    return clone(next);
  }

  function broadcastCurrent(entityId, { lastChanged, state } = {}) {
    const current = states.get(entityId);
    if (!current) throw new Error(`unknown fake entity ${entityId}`);
    if (state !== undefined || lastChanged !== undefined) {
      const changed = {
        ...clone(current),
        ...(state !== undefined ? { state } : {}),
        ...(lastChanged !== undefined ? { last_changed: lastChanged, last_updated: lastChanged } : {}),
      };
      const previous = state !== undefined ? current : null;
      broadcast(previous, changed, lastChanged ?? current.last_changed);
      return clone(changed);
    }
    broadcast(null, current, current.last_changed);
    return clone(current);
  }

  const server = createServer(async (req, res) => {
    const url = new URL(req.url, "http://127.0.0.1");
    restRequests.push({ method: req.method, path: url.pathname, at: Date.now() });
    const auth = req.headers.authorization;
    if (serverState.rejectAuth || auth !== `Bearer ${token}`) {
      res.writeHead(401, { "content-type": "application/json" });
      res.end(JSON.stringify({ message: "Unauthorized" }));
      return;
    }
    if (req.method === "GET" && url.pathname === "/api/states") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify([...states.values()].map(clone)));
      return;
    }
    if (req.method === "GET" && url.pathname.startsWith("/api/states/")) {
      const gate = heldStateGets.shift();
      if (gate) {
        gate.markStarted();
        await gate.released;
        if (res.destroyed || req.destroyed) return;
      }
      const id = decodeURIComponent(url.pathname.slice("/api/states/".length));
      const value = states.get(id);
      if (!value) {
        res.writeHead(404, { "content-type": "application/json" });
        res.end(JSON.stringify({ message: "Entity not found." }));
        return;
      }
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify(clone(value)));
      return;
    }
    if (req.method === "POST" && !catalog.light && url.pathname.startsWith("/api/services/light/")) {
      const action = url.pathname.slice("/api/services/light/".length);
      if (action !== "turn_on" && action !== "turn_off") {
        res.writeHead(404, { "content-type": "application/json" });
        res.end(JSON.stringify({ message: "Service not found." }));
        return;
      }
      let body = "";
      for await (const chunk of req) body += chunk;
      let payload;
      try { payload = JSON.parse(body || "{}"); }
      catch {
        res.writeHead(400, { "content-type": "application/json" });
        res.end(JSON.stringify({ message: "Invalid JSON" }));
        return;
      }
      const entityIds = Array.isArray(payload.entity_id) ? payload.entity_id : [payload.entity_id];
      serviceCalls.push({ action, entity_id: payload.entity_id });
      const failure = serverState.failNextServiceStatus || serverState.serviceFailureStatus;
      if (serverState.failNextServiceStatus) serverState.failNextServiceStatus = 0;
      if (failure) {
        res.writeHead(failure, { "content-type": "application/json" });
        res.end(JSON.stringify({ message: "Synthetic service failure" }));
        return;
      }
      const ignore = serverState.ignoreNextService;
      if (ignore) serverState.ignoreNextService = false;
      const updated = [];
      for (const id of entityIds) {
        if (typeof id !== "string" || !states.has(id) || !id.startsWith("light.")) {
          res.writeHead(400, { "content-type": "application/json" });
          res.end(JSON.stringify({ message: "Invalid entity_id" }));
          return;
        }
        if (!ignore) updated.push(setState(id, action === "turn_on" ? "on" : "off"));
        else updated.push(clone(states.get(id)));
      }
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify(updated));
      return;
    }
    const called = /^\/api\/services\/(\w+)\/(\w+)$/.exec(url.pathname);
    if (req.method === "POST" && called) {
      const [, domain, service] = called, spec = catalog[domain]?.[service];
      let body = "";
      for await (const chunk of req) body += chunk;
      const data = JSON.parse(body || "{}"), reply = url.searchParams.has("return_response");
      const answer = (status, value) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify(value)); };
      if (!spec || !!spec.response !== reply) return answer(400, { message: "Bad request" });
      serviceCalls.push({ domain, service, data });
      if (holdService) { await holdService; return; }
      if (data.temperature > 35) return answer(400, { message: "Provided temperature is out of range." });
      const changed = spec.sets && states.has(data.entity_id) ? [setState(data.entity_id, spec.sets)] : [];
      return answer(200, reply ? { changed_states: changed, service_response: spec.reply } : changed);
    }
    res.writeHead(404, { "content-type": "application/json" });
    res.end(JSON.stringify({ message: "Not found" }));
  });

  const wss = new WebSocketServer({ noServer: true });
  server.on("upgrade", (req, socket, head) => {
    const url = new URL(req.url, "http://127.0.0.1");
    if (url.pathname !== "/api/websocket") { socket.destroy(); return; }
    wss.handleUpgrade(req, socket, head, ws => wss.emit("connection", ws, req));
  });

  wss.on("connection", ws => {
    wsTotalConnections++;
    const conn = { ws, authed: false, subscriptionId: undefined, events: new Map() };
    sockets.add(conn);
    ws.send(JSON.stringify({ type: "auth_required", ha_version: "2024.1" }));
    ws.on("message", raw => {
      let msg;
      try { msg = JSON.parse(String(raw)); }
      catch { return; }
      wsMessages.push(msg);
      if (msg.type === "auth") {
        authAttempts++;
        if (serverState.rejectAuth || msg.access_token !== token) {
          ws.send(JSON.stringify({ type: "auth_invalid", message: "Invalid access token" }));
          ws.close(1008, "auth_invalid");
          return;
        }
        conn.authed = true;
        ws.send(JSON.stringify({ type: "auth_ok", ha_version: "2024.1" }));
        return;
      }
      if (!conn.authed) { ws.close(1008, "not authenticated"); return; }
      if (msg.type === "subscribe_events") {
        if (["service_registered", "service_removed"].includes(msg.event_type)) {
          conn.events.set(msg.event_type, msg.id);
          ws.send(JSON.stringify({ id: msg.id, type: "result", success: true, result: null }));
          return;
        }
        if (msg.event_type !== "state_changed" || typeof msg.id !== "number") {
          ws.send(JSON.stringify({ id: msg.id, type: "result", success: false, error: { code: "invalid_format", message: "bad subscription" } }));
          return;
        }
        conn.subscriptionId = msg.id;
        ws.send(JSON.stringify({ id: msg.id, type: "result", success: true, result: null }));
        return;
      }
      if (msg.type === "get_services" || msg.type === "frontend/get_translations") {
        const result = msg.type === "get_services" ? catalog : { resources: translations };
        const answer = JSON.stringify({ id: msg.id, type: "result", success: true, result });
        if (msg.type !== "get_services" && slowTranslations) { setTimeout(() => ws.send(answer), slowTranslations); slowTranslations = 0; }
        else ws.send(answer);
        return;
      }
      if (msg.type === "ping") {
        ws.send(JSON.stringify({ id: msg.id, type: "pong" }));
        return;
      }
      if (typeof msg.id === "number") {
        ws.send(JSON.stringify({ id: msg.id, type: "result", success: false, error: { code: "unknown_command", message: "unsupported" } }));
      }
    });
    ws.on("close", () => sockets.delete(conn));
    ws.on("error", () => sockets.delete(conn));
  });

  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  const url = `http://127.0.0.1:${address.port}`;

  return {
    url,
    token,
    state: id => {
      const value = states.get(id);
      return value ? clone(value) : null;
    },
    states: () => [...states.values()].map(clone),
    setState,
    addState,
    removeState,
    notifyRemoval,
    broadcastCurrent,
    addService(domain, service, spec) {
      catalog[domain] ??= {};
      catalog[domain][service] = clone(spec);
      serviceEvent("service_registered", domain, service);
    },
    removeService(domain, service) {
      delete catalog[domain][service];
      if (!Object.keys(catalog[domain]).length) delete catalog[domain];
      serviceEvent("service_removed", domain, service);
    },
    hangServices() { holdService = new Promise(() => {}); },
    restRequests,
    serviceCalls,
    wsMessages,
    get wsTotalConnections() { return wsTotalConnections; },
    get authAttempts() { return authAttempts; },
    get drops() { return drops; },
    get rejectAuth() { return serverState.rejectAuth; },
    set rejectAuth(value) { serverState.rejectAuth = !!value; },
    get failNextServiceStatus() { return serverState.failNextServiceStatus; },
    set failNextServiceStatus(value) { serverState.failNextServiceStatus = value; },
    get serviceFailureStatus() { return serverState.serviceFailureStatus; },
    set serviceFailureStatus(value) { serverState.serviceFailureStatus = value; },
    get ignoreNextService() { return serverState.ignoreNextService; },
    set ignoreNextService(value) { serverState.ignoreNextService = !!value; },
    holdNextStateGet() {
      let markStarted;
      const started = new Promise(resolve => { markStarted = resolve; });
      let release;
      const released = new Promise(resolve => { release = resolve; });
      const gate = {
        started,
        released,
        markStarted: () => markStarted(),
        release: () => release(),
      };
      heldStateGets.push(gate);
      return gate;
    },
    pendingStateGets: () => heldStateGets.length,
    readyConnections,
    dropConnections() {
      drops++;
      for (const conn of [...sockets]) {
        try { conn.ws.terminate(); } catch { /* ignore */ }
      }
      return sockets.size;
    },
    async waitFor(predicate, { timeout = 4000, interval = 20 } = {}) {
      const deadline = Date.now() + timeout;
      for (;;) {
        if (predicate()) return true;
        if (Date.now() >= deadline) return false;
        await new Promise(resolve => setTimeout(resolve, interval));
      }
    },
    async close() {
      for (const conn of [...sockets]) {
        try { conn.ws.terminate(); } catch { /* ignore */ }
      }
      sockets.clear();
      await new Promise(resolve => wss.close(() => resolve()));
      server.closeAllConnections?.();
      await new Promise(resolve => server.close(() => resolve()));
    },
  };
}
