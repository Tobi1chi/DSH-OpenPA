// src/node/index.ts
import { mkdir as mkdir2 } from "node:fs/promises";
import { homedir as homedir2 } from "node:os";
import { join as join3, resolve } from "node:path";
import z2 from "@deepseek-ai/schemastery";

// src/shared/time.ts
var cache = /* @__PURE__ */ new Map();
function formatter(timeZone) {
  let f = cache.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit"
    });
    cache.set(timeZone, f);
  }
  return f;
}
function zoned(ms, timeZone) {
  const p = {};
  for (const { type, value } of formatter(timeZone).formatToParts(ms)) p[type] = value;
  return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour), minute: Number(p.minute), second: Number(p.second) };
}
var dateOf = (ms, timeZone) => zoned(ms, timeZone).date;
function zonedMs(date, time, timeZone) {
  const guess = Date.parse(`${date}T${time.length === 5 ? `${time}:00` : time}Z`);
  let ms = guess;
  for (let i = 0; i < 2; i++) {
    const z3 = zoned(ms, timeZone);
    const shown = Date.parse(`${z3.date}T${pad(z3.hour)}:${pad(z3.minute)}:${pad(z3.second)}Z`);
    ms += guess - shown;
  }
  return ms;
}
function pad(n) {
  return String(n).padStart(2, "0");
}
function addDays(date, days) {
  const d = /* @__PURE__ */ new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
function daysBetween(from, to) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 864e5);
}
function isDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}
function dayRange(date, timeZone) {
  const fromMs = zonedMs(date, "00:00", timeZone);
  const toMs = zonedMs(addDays(date, 1), "00:00", timeZone);
  return { from: new Date(fromMs).toISOString(), to: new Date(toMs).toISOString(), fromMs, toMs };
}
function weekStart(date) {
  return addDays(date, -(((/* @__PURE__ */ new Date(date + "T00:00:00Z")).getUTCDay() + 6) % 7));
}

// src/node/avatar.ts
import { mkdir, readFile, rename, stat, unlink, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { join } from "node:path";

// src/shared/identity.ts
var AVATAR_SLOTS = ["idle", "busy", "waiting"];
var DEFAULT_BOARD = { desktop: [], phone: { order: "auto", pins: [] } };
var DEFAULT_PREFERENCES = {
  agentName: "\u732B\u732B",
  userTitle: "",
  modeNames: { assistant: "\u52A9\u7406", work: "Work" },
  accent: "#4655D4",
  board: DEFAULT_BOARD,
  persona: ""
};
var DEFAULT_IDENTITY = { ...DEFAULT_PREFERENCES, avatars: {} };
var ACCENT_PATTERN = /^#[\da-f]{6}$/i;

// src/node/avatar.ts
var MAX_BYTES = 2 * 1024 * 1024;
var PNG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
function format(bytes2) {
  if (bytes2.length >= 33 && bytes2.subarray(0, 8).equals(PNG) && bytes2.toString("ascii", 12, 16) === "IHDR")
    return { mime: "image/png", width: bytes2.readUInt32BE(16), height: bytes2.readUInt32BE(20) };
  if (bytes2.length >= 14 && /^GIF8[79]a$/.test(bytes2.toString("ascii", 0, 6)))
    return { mime: "image/gif", width: bytes2.readUInt16LE(6), height: bytes2.readUInt16LE(8) };
}
function missing(error) {
  return error.code === "ENOENT";
}
async function avatars(dataDir) {
  const dir = join(dataDir, "avatars");
  const path2 = (slot) => join(dir, slot);
  const url = (slot, version) => `/pa-ui/avatar?slot=${slot}&v=${version}`;
  const files = {};
  await Promise.all(AVATAR_SLOTS.map(async (slot) => {
    try {
      files[slot] = url(slot, String((await stat(path2(slot))).mtimeMs));
    } catch (error) {
      if (!missing(error)) throw error;
    }
  }));
  async function handle(req, res, changed) {
    const params = new URL(req.url ?? "/", "http://pa-ui").searchParams;
    const slot = AVATAR_SLOTS.find((value) => value === params.get("slot"));
    if (!slot) throw new Error("\u5F62\u8C61\u4F4D\u7F6E\u65E0\u6548");
    const target = path2(slot);
    if (req.method === "GET") {
      const bytes2 = await readFile(target).catch((error) => {
        if (!missing(error)) throw error;
      });
      const image = bytes2 && format(bytes2);
      if (!image) {
        res.statusCode = 404;
        res.end();
        return;
      }
      res.setHeader("content-type", image.mime);
      res.setHeader("cache-control", "no-store");
      res.setHeader("x-content-type-options", "nosniff");
      res.end(bytes2);
      return;
    }
    if (req.method === "DELETE") {
      await unlink(target).catch((error) => {
        if (!missing(error)) throw error;
      });
      delete files[slot];
    } else {
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > MAX_BYTES) throw new Error("\u56FE\u7247\u4E0D\u80FD\u8D85\u8FC7 2 MB");
        chunks.push(chunk);
      }
      const bytes2 = Buffer.concat(chunks);
      const image = format(bytes2);
      if (!image || !image.width || image.width !== image.height || image.width > 1024)
        throw new Error("\u8BF7\u9009\u62E9\u8FB9\u957F\u4E0D\u8D85\u8FC7 1024 \u50CF\u7D20\u7684\u6B63\u65B9\u5F62 PNG \u6216 GIF");
      await mkdir(dir, { recursive: true });
      const version = randomUUID();
      const pending = join(dir, `.${version}`);
      await writeFile(pending, bytes2);
      try {
        await rename(pending, target);
      } catch (error) {
        await unlink(pending);
        throw error;
      }
      files[slot] = url(slot, version);
    }
    changed();
    res.setHeader("content-type", "application/json");
    res.end("{}");
  }
  return { files, handle };
}

// src/shared/cardRefs.ts
function cardRefs(card) {
  const refs = /* @__PURE__ */ new Map();
  for (const ref of card.history?.flatMap((row) => row.refs ?? []) ?? []) refs.set(ref, { ref });
  for (const ref of card.refs ?? []) {
    if (typeof ref === "string") {
      if (!refs.has(ref)) refs.set(ref, { ref });
    } else refs.set(ref.ref, ref);
  }
  return [...refs.values()];
}
var mailRef = /^(?:mail|thread):\d+$/;
var agendaRef = /^(?:calendar|agenda|日程):(.+)$/;

// src/node/cardReferences.ts
function resolveCardRefs(card, agenda, timeZone) {
  const refs = cardRefs(card);
  if (!refs.length) return card;
  return { ...card, refs: refs.map((ref) => {
    const eventId = agendaRef.exec(ref.ref)?.[1];
    if (!eventId || ref.date) return ref;
    if (isDate(eventId) && Number.isFinite(Date.parse(eventId))) return { ...ref, date: eventId };
    if (!/^e\d+(?:@\d{4}-\d{2}-\d{2})?$/.test(eventId)) return ref;
    const event = agenda?.readEvent?.(eventId);
    if (!event) return ref;
    return {
      ...ref,
      title: ref.title ?? event.title,
      date: isDate(event.start) ? event.start : dateOf(Date.parse(event.start), timeZone)
    };
  }) };
}
function readCardMail(mail, card, ref, offset = 0, messageId) {
  if (!card || !mailRef.test(ref) || !cardRefs(card).some((item) => item.ref === ref)) return;
  const messages = mail.read({ id: ref, maxChars: 16e3 }).messages;
  if (messageId && !messages.some((message) => message.id === messageId)) return;
  const page = offset ? mail.read({ id: messageId ?? ref, maxChars: 16e3, offset }).messages : messages;
  return page.map(
    ({ id, subject, from, date, text, webUrl, nextOffset }) => ({ id, subject, from, date, text, webUrl, nextOffset })
  );
}
async function readSenseSources(sense) {
  if (!sense?.list) return null;
  try {
    const entries = await sense.list();
    return entries.map(({ id, label, status, capabilities }) => ({
      id,
      label: label || id,
      readable: Boolean(capabilities?.read && status !== "failed" && status !== "needs-config")
    }));
  } catch (error) {
    console.warn("[pa-ui]", error);
    return null;
  }
}
function sourceLabelMap(sources) {
  if (!sources?.length) return {};
  return Object.fromEntries(sources.map((source) => [source.id, source.label]));
}
async function readCardSource(sense, card, ref) {
  if (!sense.read || !card || !ref || !ref.includes(":") || !cardRefs(card).some((item) => item.ref === ref)) return;
  const result = await sense.read(ref, 0);
  return result?.items?.length ? result.items : void 0;
}

// src/node/day.ts
function part(read) {
  try {
    return read() ?? null;
  } catch (error) {
    console.warn("[pa-ui]", error);
    return null;
  }
}
function readDay(services, date, timeZone, now = Date.now(), sources) {
  const { from, to } = dayRange(date, timeZone);
  const today = dateOf(now, timeZone);
  const bus = services.bus();
  return {
    date,
    timeZone,
    now,
    events: part(() => services.agenda()?.events({ from, to })),
    todos: part(() => services.agenda()?.todos({ includeDone: true })),
    cards: part(() => bus?.openCards?.().map((card) => resolveCardRefs(bus.closedCards ? { ...card, closed: false } : card, services.agenda(), timeZone))),
    closedCards: part(() => bus?.closedCards?.()),
    activity: part(() => bus?.activityCounts?.({ from: addDays(weekStart(today), -175), to: today, timeZone })),
    recent: part(() => bus?.recentActivity?.({ from: dayRange(addDays(today, -2), timeZone).fromMs, limit: 9 })),
    digest: part(() => bus?.pendingDigest?.()),
    nextDigestAt: services.nextDigestAt?.(),
    mail: part(() => services.mail?.()?.search?.({ limit: 3, folder: "inbox" })),
    reminders: part(() => services.bus()?.reminders?.()),
    channels: part(() => services.gateway()?.status?.().map(({ id, state, detail, bound, since, lastInboundAt, lastOutboundAt }) => ({
      id,
      state,
      ...detail === void 0 ? {} : { detail },
      ...bound === void 0 ? {} : { bound },
      ...since === void 0 ? {} : { since },
      ...lastInboundAt === void 0 ? {} : { lastInboundAt },
      ...lastOutboundAt === void 0 ? {} : { lastOutboundAt }
    }))),
    ...sources !== void 0 ? { sources } : {},
    ...services.mail?.() ? { mailReadable: true } : {}
  };
}
function readAgendaDays(services, from, count, timeZone) {
  const agenda = services.agenda();
  return Array.from({ length: count }, (_, index) => {
    const date = addDays(from, index);
    const range = dayRange(date, timeZone);
    return { date, events: part(() => agenda?.events({ from: range.from, to: range.to })) };
  });
}
var title = (value) => {
  const text = value?.trim();
  if (!text) throw new Error("\u6807\u9898\u4E0D\u80FD\u4E3A\u7A7A");
  return text;
};
function applyAction(agenda, action) {
  switch (action.op) {
    case "todo.add":
      return agenda.addTodo({
        title: title(action.title),
        ...action.notes ? { notes: action.notes } : {},
        ...action.due ? { due: action.due } : {}
      });
    case "todo.update":
      return agenda.updateTodo(action.id, action.patch);
    case "todo.remove":
      return agenda.removeTodo(action.id);
    case "event.add":
      return agenda.addEvent({ ...action.event, title: title(action.event.title) });
    case "event.update":
      return agenda.updateEvent(action.id, action.patch);
    case "event.remove":
      return action.once ? agenda.removeEvent(action.id, { occurrence: true }) : agenda.removeEvent(action.id);
    default:
      throw new Error("\u4E0D\u8BA4\u8BC6\u7684\u64CD\u4F5C");
  }
}

// src/node/identity.ts
import z from "@deepseek-ai/schemastery";
var { agentName, userTitle, modeNames, accent, persona } = DEFAULT_PREFERENCES;
var preferenceFields = {
  agentName: z.string().min(1).max(40).default(agentName).volatile(),
  userTitle: z.string().max(40).default(userTitle).volatile(),
  modeNames: z.object({
    assistant: z.string().min(1).max(24).default(modeNames.assistant),
    work: z.string().min(1).max(24).default(modeNames.work)
  }).default(modeNames).volatile(),
  accent: z.string().pattern(ACCENT_PATTERN).default(accent).volatile(),
  board: z.object({
    desktop: z.array(z.object({
      id: z.string().required(),
      on: z.boolean().required(),
      span: z.number().required(),
      order: z.number().required()
    })).default([...DEFAULT_BOARD.desktop]),
    phone: z.object({
      order: z.union([z.const("auto"), z.const("fixed")]).default(DEFAULT_BOARD.phone.order),
      pins: z.array(z.string()).default([...DEFAULT_BOARD.phone.pins])
    }).default({ order: "auto", pins: [] })
  }).default({ desktop: [], phone: { order: "auto", pins: [] } }).volatile(),
  persona: z.string().max(500).default(persona).volatile()
};
function readPreferences(config) {
  return {
    agentName: config.agentName.get()?.trim() || agentName,
    userTitle: config.userTitle.get()?.trim() ?? userTitle,
    modeNames: {
      assistant: config.modeNames.get()?.assistant.trim() || modeNames.assistant,
      work: config.modeNames.get()?.work.trim() || modeNames.work
    },
    accent: config.accent.get() ?? accent,
    board: config.board.get() ?? DEFAULT_BOARD,
    persona: config.persona.get()?.trim() ?? persona
  };
}
function installIdentity(ctx, config, sessionId) {
  ctx.inject(["settings"], (child) => {
    child.effect(() => child.settings.configure({ auto: false }, ctx.fiber));
  });
  ctx.inject(["systemPrompt"], (child) => {
    child.systemPrompt.section({
      name: "pa-ui.identity",
      order: 120,
      interpolate: false,
      text: ({ agent }) => {
        if (agent?.session.id !== sessionId) return "";
        const identity = readPreferences(config);
        return [
          `\u4F60\u7684\u540D\u5B57\u662F${identity.agentName}\u3002`,
          identity.userTitle && `\u79F0\u547C\u7528\u6237\u4E3A${identity.userTitle}\u3002`,
          identity.persona && `\u7528\u6237\u6307\u5B9A\u7684\u4EA4\u6D41\u53E3\u543B\uFF1A${identity.persona}`
        ].filter(Boolean).join("\n");
      }
    });
  });
}

// src/node/skill.ts
import { readFile as readFile2 } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { BUNDLED_SKILL_RANK } from "@deepseek-ai/dsh-skill";
function installExtensionSkill(ctx) {
  const directory = fileURLToPath(new URL("../assets/pa-ui-extend/", import.meta.url));
  const locator = new URL("../assets/pa-ui-extend/SKILL.md", import.meta.url);
  const summary = {
    name: "pa-ui-extend",
    description: "\u4E3A PA \u7F51\u9875\u6DFB\u52A0\u81EA\u5B9A\u4E49\u770B\u677F\u7EC4\u4EF6\u3001\u624B\u673A\u89C6\u56FE\u3001\u5BF9\u8BDD\u4FA7\u680F\u548C\u8BBE\u7F6E\u9879\u3002",
    invocation: { modelInvocable: true, userInvocable: true },
    source: "bundled",
    provider: "pa-ui",
    path: fileURLToPath(locator),
    resourceBase: { kind: "directory", path: directory }
  };
  const candidate = { ...summary, rank: BUNDLED_SKILL_RANK, locator };
  ctx.inject(["skills"], (child) => {
    child.skills.registerProvider(() => ({
      name: summary.provider,
      async list() {
        return [candidate];
      },
      async get(_candidate, { signal }) {
        const raw = await readFile2(locator, { encoding: "utf8", signal });
        const content = raw.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, "").trim();
        return { ...summary, content };
      }
    }));
  });
}

// src/node/browser.ts
import { randomUUID as randomUUID2 } from "node:crypto";
import { WebSocket, WebSocketServer } from "ws";

// src/node/browser-page.ts
var browserPage = `<!doctype html><html lang="zh-CN"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>PA \u6D4F\u89C8\u5668</title><style>
*{box-sizing:border-box}body{margin:0;min-height:100dvh;display:grid;grid-template-rows:auto 1fr;background:#151618;color:#f5f5f4;font:14px system-ui}
header{display:flex;align-items:center;gap:12px;padding:10px 16px;background:#242629}
button{margin-left:auto;white-space:nowrap;border:1px solid #666;border-radius:8px;padding:7px 14px;background:#f5f5f4;color:#1c1d1f;font:inherit;cursor:pointer}
button:disabled{opacity:.55;cursor:default}#message{color:#ddd;overflow-wrap:anywhere}#screen{position:relative;min-height:0;overflow:hidden;display:grid;place-items:center}
#screen img{display:block;max-width:100%;max-height:100%;object-fit:contain}body.preview{height:100dvh;min-height:0;grid-template-rows:1fr}body.preview header{display:none}
body.preview #screen[data-status]:not([data-status=''])::after{content:attr(data-status);color:#eee;position:absolute;inset:0;display:grid;place-items:center;font-size:11px}
</style></head><body><header><strong>\u6D4F\u89C8\u5668</strong><span id="message" role="status">\u8FDE\u63A5\u4E2D\u2026</span>
<button type="button" id="toggle" disabled>\u63A5\u7BA1</button></header><div id="screen"></div>
<script src="/pa-ui/browser/view.js" type="module"></script></body></html>`;
var browserScript = String.raw`
const base = '/pa-ui/browser'
const params = new URLSearchParams(location.search)
const preview = params.has('preview')
const screen = document.querySelector('#screen')
const message = document.querySelector('#message')
const toggle = document.querySelector('#toggle')
document.body.classList.toggle('preview', preview)
let client, token, agentName, demo, connected, controlReady, transitioning, renderId = 0
const status = text => { message.textContent = text; screen.dataset.status = text === '仅查看' ? '' : text }
const action = async (action, token) => {
  const response = await fetch(base + '/control', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, token }),
  })
  const result = await response.json()
  if (!response.ok) throw new Error(result.error)
  return result
}
async function render() {
  const id = ++renderId
  client?.disconnect()
  client = undefined
  screen.replaceChildren()
  if (demo) {
    const img = new Image()
    img.src = demo
    img.alt = '浏览器实时画面预览'
    screen.append(img)
    connected = true
    status(token ? '接管中' : '仅查看')
    return
  }
  connected = false
  status('连接中…')
  const { default: RFB } = await import(base + '/assets/core/rfb.js')
  if (id !== renderId) return
  const url = new URL(base + '/websockify', location.href)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  if (token) url.searchParams.set('control', token)
  const viewer = client = new RFB(screen, url.href, { shared: true, wsProtocols: ['binary'] })
  viewer.viewOnly = !token
  viewer.scaleViewport = true
  viewer.addEventListener('connect', () => {
    if (id !== renderId) return
    connected = true
    toggle.disabled = preview || !controlReady || transitioning
    status(token ? '接管中' : '仅查看')
    if (!token && !toggle.disabled && params.has('takeover')) toggle.focus()
  })
  viewer.addEventListener('disconnect', () => {
    if (id !== renderId) return
    connected = false
    toggle.disabled = true
    const hadControl = Boolean(token)
    token = undefined
    toggle.textContent = '接管'
    if (hadControl) void render().catch(error => status(error.message))
    else status('浏览器画面已断开')
  })
  viewer.addEventListener('securityfailure', () => status('noVNC 验证失败'))
}
toggle.onclick = async () => {
  transitioning = toggle.disabled = true
  try {
    if (token) {
      await action('handBack', token)
      token = undefined
    } else {
      status('等待浏览器暂停…')
      token = (await action('takeOver')).token
    }
    toggle.textContent = token ? '还给' + agentName : '接管'
    await render()
  } catch (error) { status(error.message) }
  finally { transitioning = false; toggle.disabled = !connected }
}
window.addEventListener('pagehide', () => {
  if (token) void fetch(base + '/control', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'handBack', token }), keepalive: true }).catch(() => {})
})
try {
  const response = await fetch(base + '/status')
  if (!response.ok) throw new Error('浏览器还没接上')
  const state = await response.json()
  demo = state.previewImage
  agentName = state.agentName
  controlReady = state.running
  if (!state.running && !demo) throw new Error('浏览器未运行')
  await render()
  if (demo && !preview) {
    toggle.disabled = false
    if (params.has('takeover')) toggle.focus()
  }
} catch (error) { status(error.message) }
`;

// src/node/rfb.ts
function viewOnlyRfb(send) {
  let phase = 0;
  let buffer = Buffer.alloc(0);
  return (data) => {
    buffer = Buffer.concat([buffer, data]);
    while (buffer.length) {
      let length;
      if (phase === 0) {
        length = 12;
        if (buffer.length < length) break;
        if (buffer.subarray(0, length).toString() !== "RFB 003.008\n") return false;
        phase++;
      } else if (phase < 3) {
        if (buffer[0] !== 1) return false;
        length = 1;
        phase++;
      } else {
        switch (buffer[0]) {
          case 0:
            length = 20;
            break;
          // SetPixelFormat
          case 2:
            if (buffer.length < 4) return true;
            length = 4 + 4 * buffer.readUInt16BE(2);
            break;
          case 3:
          case 150:
            length = 10;
            break;
          // FramebufferUpdateRequest, EnableContinuousUpdates
          case 248:
            if (buffer.length < 9) return true;
            length = 9 + buffer.readUInt8(8);
            break;
          case 6: {
            if (buffer.length < 8) return true;
            const skip = 8 + Math.abs(buffer.readInt32BE(4));
            if (buffer.length < skip) return true;
            buffer = buffer.subarray(skip);
            continue;
          }
          default:
            return false;
        }
        if (buffer.length < length) break;
      }
      send(buffer.subarray(0, length));
      buffer = buffer.subarray(length);
    }
    return true;
  };
}

// src/node/browser.ts
var path = "/pa-ui/browser";
var wsPath = path + "/websockify";
var methods = /* @__PURE__ */ new Set(["pause", "resume", "takeOver", "handBack"]);
var bytes = (data) => Buffer.isBuffer(data) ? data : Array.isArray(data) ? Buffer.concat(data) : Buffer.from(data);
function proxyOrigin(viewUrl) {
  const url = new URL(viewUrl);
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("noVNC \u5730\u5740\u9700\u8981\u4F7F\u7528 HTTP \u6216 HTTPS");
  return new URL(url.origin);
}
function installBrowser(ctx, options) {
  const { browser, authenticate, json: json2 } = options;
  const upstream = (service) => proxyOrigin(options.target || service.viewUrl);
  const ws = new WebSocketServer({ noServer: true, maxPayload: 1024 * 1024 });
  let control;
  const handBack = async (lease) => {
    if (lease !== control) return;
    control = void 0;
    clearTimeout(lease.timer);
    lease.socket?.terminate();
    return lease.service.control("handBack");
  };
  const expire = (lease) => {
    void handBack(lease).catch(() => {
    });
  };
  const files = (res, service, pathname) => {
    if (!pathname.startsWith(path + "/assets/")) return json2(res, 404, { error: "\u9875\u9762\u4E0D\u5B58\u5728" });
    const name2 = pathname.slice(path.length + "/assets/".length);
    if (!/^(?:core|vendor)\/[\w./-]+\.m?js$/.test(name2) || name2.split("/").includes("..")) return json2(res, 404, { error: "\u9875\u9762\u4E0D\u5B58\u5728" });
    const url = new URL("/" + name2, upstream(service));
    return fetch(url, { redirect: "error", signal: AbortSignal.timeout(5e3) }).then(async (response) => {
      if (!response.ok) return json2(res, 502, { error: "\u8BFB\u4E0D\u5230 noVNC \u8D44\u6E90" });
      res.setHeader("Content-Type", "text/javascript; charset=utf-8");
      res.end(Buffer.from(await response.arrayBuffer()));
    }, () => json2(res, 502, { error: "\u8FDE\u4E0D\u4E0A noVNC" }));
  };
  ctx.effect(() => {
    const http = ctx.webServer.register({
      kind: "prefix",
      path,
      async handler(req, res) {
        const rejected = authenticate(req);
        if (rejected) {
          res.statusCode = rejected;
          res.end();
          return;
        }
        const service = browser();
        if (!service) return json2(res, 404, { error: "\u6D4F\u89C8\u5668\u8FD8\u6CA1\u63A5\u4E0A" });
        const url = new URL(req.url ?? "/", "http://local");
        res.setHeader("X-Content-Type-Options", "nosniff");
        res.setHeader("Cache-Control", "no-store");
        res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
        if (url.pathname === path + "/control" && req.method === "POST") {
          if (!req.headers["content-type"]?.startsWith("application/json")) return json2(res, 415, { error: "\u9700\u8981 application/json" });
          const { action, token } = await options.body(req);
          if (!methods.has(action)) return json2(res, 400, { error: "\u4E0D\u8BA4\u8BC6\u7684\u64CD\u4F5C" });
          if (action === "handBack") {
            if (!control || token !== control.token) return json2(res, 409, { error: "\u5F53\u524D\u6807\u7B7E\u9875\u6CA1\u6709\u63A5\u7BA1" });
            return json2(res, 200, await handBack(control));
          }
          if (control) return json2(res, 409, { error: "\u6D4F\u89C8\u5668\u6B63\u5728\u88AB\u63A5\u7BA1" });
          if (action === "takeOver") {
            const lease = control = { token: randomUUID2(), service };
            try {
              const result = await service.control(action);
              if (!result.takenOver || control !== lease) throw new Error("\u6D4F\u89C8\u5668\u63A5\u7BA1\u5931\u8D25");
              lease.timer = setTimeout(() => expire(lease), service.previewImage ? 6e5 : 15e3).unref();
              return json2(res, 200, { ...result, token: lease.token });
            } catch (error) {
              await handBack(lease);
              throw error;
            }
          }
          return json2(res, 200, await service.control(action));
        }
        if (req.method !== "GET") return json2(res, 405, { error: "\u4E0D\u652F\u6301\u6B64\u8BF7\u6C42" });
        switch (url.pathname) {
          case path + "/status":
            return json2(res, 200, { ...await service.status(), previewImage: service.previewImage, agentName: options.agentName() });
          case path:
            res.setHeader("Content-Type", "text/html; charset=utf-8");
            res.setHeader("Content-Security-Policy", "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src 'self' data:; connect-src 'self' ws: wss:; frame-ancestors 'self'");
            res.end(browserPage);
            return;
          case path + "/view.js":
            res.setHeader("Content-Type", "text/javascript; charset=utf-8");
            res.end(browserScript);
            return;
          default:
            return files(res, service, url.pathname);
        }
      }
    });
    const upgrade = ctx.webServer.registerUpgrade({
      path: wsPath,
      handler(req, socket, head) {
        const rejected = authenticate(req);
        if (rejected) {
          socket.end(`HTTP/1.1 ${rejected} Forbidden\r
Connection: close\r
\r
`);
          return;
        }
        const service = browser();
        if (!service) {
          socket.destroy();
          return;
        }
        const token = new URL(req.url ?? "/", "http://local").searchParams.get("control");
        const lease = token && control?.token === token && control.service === service && !control.socket ? control : void 0;
        if (token && !lease) {
          socket.destroy();
          return;
        }
        const target = new URL("/websockify", upstream(service));
        target.protocol = target.protocol === "https:" ? "wss:" : "ws:";
        ws.handleUpgrade(req, socket, head, (downstream) => {
          if (lease) lease.socket = downstream;
          const remote = new WebSocket(target, "binary", { handshakeTimeout: 5e3 });
          const stop = () => {
            downstream.terminate();
            remote.terminate();
          };
          const send = (data) => {
            if (remote.readyState === WebSocket.OPEN) remote.send(data);
          };
          const relay = lease ? (data) => {
            send(data);
            return true;
          } : viewOnlyRfb(send);
          remote.on("open", () => {
            if (lease) clearTimeout(lease.timer);
          });
          remote.on("message", (data, binary) => {
            if (!binary || downstream.bufferedAmount > 16 * 1024 * 1024) stop();
            else if (downstream.readyState === WebSocket.OPEN) downstream.send(data, { binary: true });
          });
          remote.on("error", stop).on("close", stop);
          downstream.on("message", (data, binary) => {
            if (!binary || !relay(bytes(data))) stop();
          });
          downstream.on("error", stop).on("close", () => {
            remote.terminate();
            if (lease) expire(lease);
          });
        });
      }
    });
    return () => {
      http();
      upgrade();
      if (control) expire(control);
      for (const peer of ws.clients) peer.terminate();
      ws.close();
    };
  }, "pa-ui: browser proxy");
}

// src/node/voice.ts
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join as join2 } from "node:path";
function defaultVoiceDataDir() {
  return join2(process.env.PA_DATA_DIR || process.env.DSH_HOME || join2(homedir(), ".dsh"), "pa-voice");
}
function readJsonSafe(path2) {
  try {
    return JSON.parse(readFileSync(path2, "utf8"));
  } catch {
    return void 0;
  }
}
function readHotwords(voiceDir) {
  const parsed = readJsonSafe(join2(voiceDir, "hotwords.json"));
  const rawList = Array.isArray(parsed) ? parsed : parsed && typeof parsed === "object" && Array.isArray(parsed.hotwords) ? parsed.hotwords : [];
  const seen = /* @__PURE__ */ new Set();
  const result = [];
  for (const item of rawList) {
    if (typeof item !== "string") continue;
    const trimmed = item.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    result.push(trimmed);
  }
  return result;
}
function writeHotwords(voiceDir, words) {
  const seen = /* @__PURE__ */ new Set();
  const cleaned = [];
  for (const item of words) {
    const trimmed = item.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    cleaned.push(trimmed);
  }
  const file = join2(voiceDir, "hotwords.json");
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify({ hotwords: cleaned }, null, 2)}
`, "utf8");
  return cleaned;
}
function readVoiceToolsSummary(voiceDir) {
  const parsed = readJsonSafe(join2(voiceDir, "tools.json"));
  const list = Array.isArray(parsed) ? parsed : parsed && typeof parsed === "object" && Array.isArray(parsed.tools) ? parsed.tools : [];
  const result = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const rec = item;
    const name2 = typeof rec.name === "string" ? rec.name.trim() : "";
    const description = typeof rec.description === "string" ? rec.description.trim() : "";
    if (!name2) continue;
    const kind = rec.exec ? "exec" : rec.http ? "http" : rec.script ? "script" : "custom";
    const timeoutMs = typeof rec.timeoutMs === "number" ? rec.timeoutMs : void 0;
    result.push({ name: name2, description, kind, timeoutMs });
  }
  return result;
}
function readPublicVoiceConfig(voiceDir) {
  const parsed = readJsonSafe(join2(voiceDir, "config.json"));
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { configuredProviders: [] };
  }
  const rec = parsed;
  const configuredProviders = ["seeduplex", "elevenlabs", "qwenElevenlabs"].filter((key) => {
    const section = rec[key];
    return Boolean(section && typeof section === "object" && !Array.isArray(section));
  });
  const qwen = rec.qwenElevenlabs;
  const funasrUrl = qwen && typeof qwen === "object" && typeof qwen.funasrUrl === "string" ? qwen.funasrUrl.trim() || void 0 : void 0;
  return { configuredProviders, funasrUrl };
}
function readVoiceSnapshot(voiceDir, service) {
  const { configuredProviders, funasrUrl } = readPublicVoiceConfig(voiceDir);
  return {
    mounted: Boolean(service),
    active: Boolean(service?.active),
    canLaunch: service?.webCallAvailable === true,
    providers: service?.providers?.list() ?? [],
    configuredProviders,
    hotwords: readHotwords(voiceDir),
    tools: readVoiceToolsSummary(voiceDir),
    funasrConfigured: Boolean(funasrUrl)
  };
}
async function mutateVoiceHotword(voiceDir, payload, fetchImpl = fetch) {
  const action = payload.action === "remove" ? "remove" : "add";
  const word = typeof payload.word === "string" ? payload.word.trim() : "";
  if (!word) throw new Error("\u70ED\u8BCD\u4E0D\u80FD\u4E3A\u7A7A");
  const current = readHotwords(voiceDir);
  const next = action === "add" ? writeHotwords(voiceDir, [...current, word]) : writeHotwords(voiceDir, current.filter((item) => item !== word));
  const { funasrUrl } = readPublicVoiceConfig(voiceDir);
  let synced = false;
  if (funasrUrl) {
    try {
      const response = await fetchImpl(`${funasrUrl.replace(/\/+$/, "")}/hotwords`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "set", words: next }),
        signal: AbortSignal.timeout(1500)
      });
      synced = response.ok;
    } catch {
      synced = false;
    }
  }
  return { hotwords: next, synced };
}

// src/node/index.ts
var name = "pa-ui";
var inject = ["webServer", "connection"];
var Config = z2.object({
  mainSessionId: z2.string().default("pa-main"),
  dataDir: z2.string(),
  timeZone: z2.string(),
  browserProxyTarget: z2.string(),
  ...preferenceFields
});
var MAX_BODY = 64 * 1024;
function json(res, status, payload) {
  res.statusCode = status;
  res.setHeader("content-type", "application/json; charset=utf-8");
  res.setHeader("cache-control", "no-store");
  res.end(JSON.stringify(payload));
}
async function body(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.byteLength;
    if (size > MAX_BODY) throw new Error("\u5185\u5BB9\u592A\u957F");
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
async function apply(ctx, config) {
  const dataDir = config.dataDir ?? process.env.PA_DATA_DIR ?? join3(process.env.DSH_HOME ?? join3(homedir2(), ".dsh"), "pa");
  const cwd = resolve(dataDir, "workspace");
  const sessionId = config.mainSessionId ?? "pa-main";
  const avatar = await avatars(resolve(dataDir));
  const identity = () => ({ ...readPreferences(config), avatars: { ...avatar.files } });
  installIdentity(ctx, config, sessionId);
  installExtensionSkill(ctx);
  const jobs = () => ctx.get("paJobs");
  const services = {
    agenda: () => ctx.get("paAgenda"),
    bus: () => ctx.get("paAgentmsg"),
    gateway: () => ctx.get("paImGateway"),
    mail: () => ctx.get("paMailSource"),
    sense: () => ctx.get("paSense"),
    nextDigestAt: () => jobs()?.nextDigestAt?.()
  };
  const timeZone = () => services.agenda()?.timeZone ?? config.timeZone ?? process.env.TZ ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  const authenticate = (req) => {
    const connection = Reflect.get(ctx, "connection");
    return connection.requestRejection(req);
  };
  const rejected = (req, res) => {
    const status = authenticate(req);
    if (status === void 0) return false;
    res.statusCode = status;
    res.end();
    return true;
  };
  const route = (path2, methods2, handler) => {
    ctx.effect(() => ctx.webServer.register({
      kind: "exact",
      path: path2,
      handler: async (req, res) => {
        if (rejected(req, res)) return;
        if (!methods2.split(", ").includes(req.method ?? "")) {
          res.statusCode = 405;
          res.setHeader("allow", methods2);
          res.end();
          return;
        }
        try {
          await handler(req, res);
        } catch (error) {
          ctx.get("logger")?.("pa-ui").warn(error);
          if (!res.headersSent) json(res, 400, { error: error instanceof Error ? error.message : String(error) });
        }
      }
    }), `pa-ui: ${path2}`);
  };
  installBrowser(ctx, {
    browser: () => ctx.get("paBrowser"),
    target: config.browserProxyTarget,
    agentName: () => identity().agentName,
    authenticate,
    body,
    json
  });
  route("/pa-ui/bootstrap", "GET", async (_req, res) => {
    await mkdir2(cwd, { recursive: true });
    const sourceLabels = sourceLabelMap(await readSenseSources(services.sense?.()));
    json(res, 200, { sessionId, cwd, timeZone: timeZone(), identity: identity(), sourceLabels });
  });
  route("/pa-ui/avatar", "GET, POST, DELETE", (req, res) => avatar.handle(req, res, notifyIdentity));
  route("/pa-ui/day", "GET", async (req, res) => {
    const date = new URL(req.url ?? "/", "http://x").searchParams.get("date") ?? "";
    const zone = timeZone();
    const sources = await readSenseSources(services.sense?.());
    json(res, 200, readDay(services, isDate(date) ? date : dateOf(Date.now(), zone), zone, Date.now(), sources));
  });
  route("/pa-ui/action", "POST", async (req, res) => {
    if (!req.headers["content-type"]?.startsWith("application/json")) {
      json(res, 415, { error: "\u9700\u8981 application/json" });
      return;
    }
    const agenda = services.agenda();
    if (!agenda) {
      json(res, 503, { error: "\u65E5\u7A0B\u670D\u52A1\u8FD8\u6CA1\u88C5\u597D" });
      return;
    }
    json(res, 200, { ok: true, result: applyAction(agenda, await body(req)) ?? null });
    notify();
  });
  const readCard = (id) => {
    const bus = services.bus();
    return bus?.cardDetail?.(id) ?? bus?.openCards?.().find((card) => card.id === id) ?? bus?.closedCards?.().find((card) => card.id === id);
  };
  route("/pa-ui/card", "GET", (req, res) => {
    const id = new URL(req.url ?? "/", "http://x").searchParams.get("id") ?? "";
    const card = readCard(id);
    if (!card) return json(res, 404, { error: "\u6CA1\u6709\u627E\u5230\u8FD9\u4EF6\u4E8B" });
    json(res, 200, resolveCardRefs(card, services.agenda(), timeZone()));
  });
  route("/pa-ui/model-roles", "GET", (_req, res) => {
    json(res, 200, services.bus()?.modelRoles?.() ?? []);
  });
  const voiceDataDir = defaultVoiceDataDir();
  route("/pa-ui/voice", "GET", (_req, res) => {
    const voice = ctx.get("paVoice");
    json(res, 200, readVoiceSnapshot(voiceDataDir, voice));
  });
  route("/pa-ui/voice/launch", "POST", (req, res) => {
    if (req.headers["sec-fetch-site"] && req.headers["sec-fetch-site"] !== "same-origin") {
      return json(res, 403, { error: "\u8BF7\u4ECE PA \u7F51\u9875\u6253\u5F00\u8BED\u97F3" });
    }
    if (!req.headers["content-type"]?.startsWith("application/json")) {
      return json(res, 415, { error: "\u9700\u8981 application/json" });
    }
    const voice = ctx.get("paVoice");
    const url = voice?.startWebCall?.();
    if (!url) return json(res, 409, { error: "\u8BED\u97F3\u670D\u52A1\u6682\u4E0D\u53EF\u7528\u6216\u5DF2\u6709\u901A\u8BDD\uFF0C\u8BF7\u7A0D\u540E\u518D\u8BD5" });
    json(res, 200, { url });
  });
  route("/pa-ui/voice/hotwords", "POST", async (req, res) => {
    if (!req.headers["content-type"]?.startsWith("application/json")) {
      json(res, 415, { error: "\u9700\u8981 application/json" });
      return;
    }
    const payload = await body(req);
    json(res, 200, await mutateVoiceHotword(voiceDataDir, payload));
  });
  route("/pa-ui/surfacing", "GET", (req, res) => {
    const callId = new URL(req.url ?? "/", "http://x").searchParams.get("call") ?? "";
    const record = services.bus()?.surfacingForCall?.(callId);
    json(res, 200, record ? { cause: record.cause, reason: record.reason, causeMessageId: record.causeMessageId } : null);
  });
  route("/pa-ui/card-mail", "GET", (req, res) => {
    const params = new URL(req.url ?? "/", "http://x").searchParams;
    const mail = services.mail?.();
    const card = readCard(params.get("card") ?? "");
    const offset = Math.max(0, Math.trunc(Number(params.get("offset")) || 0));
    let contents = void 0;
    try {
      contents = mail && readCardMail(mail, card, params.get("ref") ?? "", offset, params.get("message") ?? void 0);
    } catch {
    }
    if (!contents?.length) return json(res, 404, { error: "\u6CA1\u6709\u627E\u5230\u8FD9\u5C01\u90AE\u4EF6" });
    json(res, 200, contents);
  });
  route("/pa-ui/card-source", "GET", async (req, res) => {
    const params = new URL(req.url ?? "/", "http://x").searchParams;
    const sense = services.sense?.();
    const card = readCard(params.get("card") ?? "");
    let contents = void 0;
    try {
      contents = sense && await readCardSource(sense, card, params.get("ref") ?? "");
    } catch {
    }
    if (!contents?.length) return json(res, 404, { error: "\u6CA1\u6709\u627E\u5230\u8FD9\u6761\u6765\u6E90\u8BB0\u5F55" });
    json(res, 200, contents);
  });
  route("/pa-ui/agenda", "GET", (req, res) => {
    const params = new URL(req.url ?? "/", "http://x").searchParams;
    const from = params.get("from") ?? "";
    const to = params.get("to") ?? "";
    const count = daysBetween(from, to) + 1;
    if (!isDate(from) || !isDate(to) || !(count >= 1 && count <= 42))
      throw new Error("\u65E5\u671F\u8303\u56F4\u65E0\u6548");
    json(res, 200, readAgendaDays(services, from, count, timeZone()));
  });
  const streams = /* @__PURE__ */ new Set();
  const sendIdentity = (res, current) => {
    res.write(`event: identity
data: ${JSON.stringify(current)}

`);
  };
  const notifyIdentity = () => {
    const current = identity();
    for (const res of streams) sendIdentity(res, current);
  };
  ctx.on("loader/volatile-update", notifyIdentity);
  let pending;
  const notify = () => {
    pending ??= setTimeout(() => {
      pending = void 0;
      for (const res of streams) res.write("event: change\ndata: {}\n\n");
    }, 30);
  };
  route("/pa-ui/events", "GET", (_req, res) => {
    res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store", "x-accel-buffering": "no" });
    res.write("retry: 3000\n\n");
    streams.add(res);
    sendIdentity(res, identity());
    const beat = setInterval(() => res.write(": beat\n\n"), 25e3);
    res.on("close", () => {
      clearInterval(beat);
      streams.delete(res);
    });
  });
  const watched = /* @__PURE__ */ new Map();
  const watchers = { paAgenda: services.agenda, paAgentmsg: services.bus, paImGateway: services.gateway, paJobs: jobs };
  const watch = (key) => {
    const service = watchers[key]();
    if (watched.get(key)?.service === service) return;
    watched.get(key)?.off?.();
    watched.set(key, { service, off: service?.onChange?.(notify) });
    notify();
  };
  ctx.on("internal/service", (key) => {
    if (key === "paAgenda" || key === "paAgentmsg" || key === "paImGateway" || key === "paJobs") watch(key);
    else if (key === "paSense") notify();
  });
  for (const key of Object.keys(watchers)) watch(key);
  ctx.effect(() => () => {
    for (const { off } of watched.values()) off?.();
    clearTimeout(pending);
    for (const res of streams) res.end();
    streams.clear();
  }, "pa-ui: streams");
}
export {
  Config,
  apply,
  inject,
  name
};
