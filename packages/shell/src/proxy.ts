// PA 的对外请求都交给本机的一个转发口，由它给每条新连接现选代理，换代理不用重启。
// 先后：.env 手写的代理（bin/pa.mjs 直接用它，不开转发口）> 本机 Clash > 系统默认（桌面设置，没设过就看环境变量）。
import { execFile } from "node:child_process";
import { readdirSync, readFileSync, readlinkSync } from "node:fs";
import http, { type IncomingMessage, type Server } from "node:http";
import net, { BlockList, type Socket } from "node:net";
import tls from "node:tls";
import type { Duplex } from "node:stream";
import { promisify } from "node:util";

/** http 和 https 分别是访问这两种网址时用的代理，没有就直连。 */
export interface Route { from: "clash" | "desktop" | "env"; http?: URL; https?: URL; skip: string[] }
export interface SystemProxy { http?: string; https?: string; skip?: string }

const run = promisify(execFile);
const list = (value: string) => value.split(/[\s,]+/).filter(Boolean);

function proxyUrl(value?: string): URL | undefined {
  if (!value?.trim()) return;
  const url = URL.parse(value.includes("://") ? value : `http://${value}`);
  return url?.hostname && /^https?:$/.test(url.protocol) ? url : undefined;
}

export function envRoute(system: SystemProxy): Route {
  return { from: "env", http: proxyUrl(system.http), https: proxyUrl(system.https), skip: list(system.skip ?? "") };
}

/** 读 `dconf dump /system/proxy/`。它只列设置过的项，所以分得清「选了关闭」和「从没设置过」。 */
export function desktopRoute(dump: string): Route | undefined {
  const keys = new Map<string, string>();
  let group = "";
  for (const line of dump.split("\n")) {
    const head = /^\[(.*)\]$/.exec(line), pair = /^([\w-]+)=(.*)$/.exec(line);
    if (head) group = head[1];
    else if (pair) keys.set(`${group}/${pair[1]}`, pair[2]);
  }
  const text = (key: string) => keys.get(key)?.replace(/^'(.*)'$/, "$1") ?? "";
  const skip = [...text("//ignore-hosts").matchAll(/'([^']*)'/g)].map(match => match[1]);
  if (text("//mode") === "none") return { from: "desktop", skip };
  if (text("//mode") !== "manual") return; // PAC 不支持
  const at = (kind: string) => text(`${kind}/host`) && Number(text(`${kind}/port`))
    ? proxyUrl(`${text(`${kind}/host`)}:${text(`${kind}/port`)}`) : undefined;
  const plain = at("http"), secure = at("https");
  return plain || secure ? { from: "desktop", http: plain ?? secure, https: secure ?? plain, skip } : undefined; // 只填了 SOCKS 也不支持
}

const wildcard = new Set(["00000000", "0100007F", "0".repeat(32), "0".repeat(24) + "01000000", "0000000000000000FFFF00000100007F"]);
const usualPorts = [7890, 7897, 7893];

/** 本机 Clash 可能的代理端口。它以别的用户运行时看不到它开了哪些端口，只试常用的几个。 */
function clashPorts(): { pid: string; port: number }[] {
  const pids: string[] = [];
  try {
    for (const pid of readdirSync("/proc")) {
      if (!/^\d+$/.test(pid)) continue;
      try { if (/clash|mihomo/i.test(readFileSync(`/proc/${pid}/comm`, "utf8"))) pids.push(pid); } catch { /* 刚退出 */ }
    }
  } catch { return []; } // 没有 /proc 的系统
  if (!pids.length) return [];
  const ports = new Map<string, number>();
  for (const file of ["/proc/net/tcp", "/proc/net/tcp6"]) {
    let rows: string[];
    try { rows = readFileSync(file, "utf8").split("\n").slice(1); } catch { continue; }
    for (const row of rows) {
      const cell = row.trim().split(/\s+/), [ip, port] = (cell[1] ?? "").split(":");
      if (cell[3] === "0A" && wildcard.has(ip)) ports.set(cell[9], Number.parseInt(port, 16));
    }
  }
  return pids.flatMap(pid => {
    let open: number[];
    try {
      open = readdirSync(`/proc/${pid}/fd`).flatMap(fd => {
        try { return ports.get(/^socket:\[(\d+)\]$/.exec(readlinkSync(`/proc/${pid}/fd/${fd}`))?.[1] ?? "") ?? []; } catch { return []; }
      });
    } catch { open = usualPorts.filter(port => [...ports.values()].includes(port)); }
    return [...new Set(open)].map(port => ({ pid, port }));
  });
}

/** Clash 收到 CONNECT 会先答应再去连，所以指向本机的废弃端口也能认出来，不产生对外流量。 */
function speaksProxy(port: number): Promise<boolean> {
  return new Promise(resolve => {
    const socket = net.connect(port, "127.0.0.1", () => socket.write("CONNECT 127.0.0.1:9 HTTP/1.1\r\nHost: 127.0.0.1:9\r\n\r\n"));
    const done = (yes: boolean) => { socket.destroy(); resolve(yes); };
    socket.setTimeout(1000, () => done(false));
    socket.once("data", data => done(/^HTTP\/1\.\d 200/.test(data.toString("latin1"))));
    socket.once("error", () => done(false));
    socket.once("close", () => done(false));
  });
}

let clash: { id: string; found: boolean }[] = [];
async function clashRoute(): Promise<Route | undefined> {
  const now = clashPorts();
  const known = await Promise.all(now.map(async ({ pid, port }) => {
    const id = `${pid}:${port}`; // 同一个进程的端口只问一次，免得刷它的日志
    return { id, port, found: clash.find(old => old.id === id)?.found ?? await speaksProxy(port) };
  }));
  clash = known;
  const hit = known.filter(item => item.found).sort((a, b) => (usualPorts.indexOf(a.port) + 1 || 99) - (usualPorts.indexOf(b.port) + 1 || 99))[0];
  const url = hit && new URL(`http://127.0.0.1:${hit.port}`);
  return url && { from: "clash", http: url, https: url, skip: ["*.local"] };
}

/** 现在该用哪个代理。 */
export async function currentRoute(system: SystemProxy): Promise<Route> {
  const found = await clashRoute();
  if (found) return found;
  const dump = await run("dconf", ["dump", "/system/proxy/"], { timeout: 2000 }).then(result => result.stdout, () => "");
  return desktopRoute(dump) ?? envRoute(system);
}

const nearby = new BlockList();
for (const [address, bits] of [["127.0.0.0", 8], ["10.0.0.0", 8], ["172.16.0.0", 12], ["192.168.0.0", 16], ["169.254.0.0", 16]] as const) nearby.addSubnet(address, bits);
nearby.addAddress("::1", "ipv6");
nearby.addSubnet("fc00::", 7, "ipv6");
nearby.addSubnet("fe80::", 10, "ipv6");

/** 本机和局域网地址一律直连，其余看这个来源自己的例外名单。 */
export function skips(host: string, port: number, rules: string[]): boolean {
  const name = host.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, ""), family = net.isIP(name);
  if (name === "localhost" || name.endsWith(".localhost")) return true;
  if (family && nearby.check(name, family === 6 ? "ipv6" : "ipv4")) return true;
  return rules.some(raw => {
    const rule = raw.toLowerCase();
    if (rule === "*") return true;
    const [base, bits] = rule.split("/"), kind = net.isIP(base);
    if (bits !== undefined) {
      if (!kind || kind !== family || !(Number(bits) <= (kind === 6 ? 128 : 32))) return false;
      const range = new BlockList();
      range.addSubnet(base, Number(bits), kind === 6 ? "ipv6" : "ipv4");
      return range.check(name, kind === 6 ? "ipv6" : "ipv4");
    }
    const [, target, only] = kind ? [rule, rule, undefined] : /^(.*?)(?::(\d+))?$/.exec(rule) ?? [];
    if (!target || (only && Number(only) !== port)) return false;
    const suffix = target.replace(/^\*?\./, "");
    return name === suffix || (!net.isIP(suffix) && name.endsWith(`.${suffix}`));
  });
}

const auth = (proxy: URL) => proxy.username
  ? { "proxy-authorization": `Basic ${Buffer.from(`${decodeURIComponent(proxy.username)}:${decodeURIComponent(proxy.password)}`).toString("base64")}` } : {};

function dial(host: string, port: number, secure = false): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const name = host.replace(/^\[|\]$/g, "");
    const socket = secure ? tls.connect({ host: name, port, servername: net.isIP(name) ? undefined : name }) : net.connect(port, name);
    const fail = (error: Error) => { socket.destroy(); reject(error); };
    socket.setTimeout(15_000, () => fail(new Error("连接超时")));
    socket.once("error", fail);
    socket.once(secure ? "secureConnect" : "connect", () => {
      socket.off("error", fail);
      socket.setTimeout(0);
      socket.setNoDelay(true);
      socket.setKeepAlive(true, 30_000);
      resolve(socket);
    });
  });
}

const dialProxy = (proxy: URL) => dial(proxy.hostname, Number(proxy.port) || (proxy.protocol === "https:" ? 443 : 80), proxy.protocol === "https:");
export const describe = (route: Route) => {
  const url = route.https ?? route.http, name = { clash: "本机 Clash", desktop: "桌面设置", env: "环境变量" }[route.from];
  return url ? `${url.protocol}//${url.host}（${name}）` : `直连（${name}）`;
};

export interface Forwarder { port: number; close(): void }

/** 开转发口。`choose` 说出此刻的代理，`log` 只在选择变化时收到一行，不含账号密码。 */
export async function serve(port: number, choose: () => Promise<Route>, log: (line: string) => void = () => {}, freshMs = 3000): Promise<Forwarder> {
  let cached: Promise<Route> | undefined, until = 0, last = "";
  const route = () => {
    if (!cached || Date.now() > until) {
      until = Date.now() + freshMs;
      cached = choose().then(next => {
        const line = describe(next);
        if (line !== last) log(`代理：${line}`);
        last = line;
        return next;
      });
    }
    return cached;
  };
  const pick = async (kind: "http" | "https", host: string, at: number) => {
    const now = await route(), proxy = now[kind];
    // 指回自己会绕圈
    const self = proxy && Number(proxy.port) === bound && skips(proxy.hostname, bound, []) && /^(localhost|127\.|\[::1\])/.test(proxy.hostname);
    return proxy && !self && !skips(host, at, now.skip) ? proxy : undefined;
  };
  /** 连不上选中的代理时重新看一次设置，比如 Clash 刚退出。仍是同一个就报错，不悄悄直连。 */
  const open = async (kind: "http" | "https", host: string, at: number): Promise<{ socket: Socket; proxy?: URL }> => {
    const proxy = await pick(kind, host, at);
    if (!proxy) return { socket: await dial(host, at) };
    try {
      return { socket: await dialProxy(proxy), proxy };
    } catch (error) {
      cached = undefined;
      const next = await pick(kind, host, at);
      if (next?.href === proxy.href) throw error;
      return next ? { socket: await dialProxy(next), proxy: next } : { socket: await dial(host, at) };
    }
  };

  const server: Server = http.createServer({ requestTimeout: 0 }, async (request, response) => {
    const url = URL.parse(request.url ?? "");
    if (url?.protocol !== "http:") { response.writeHead(400).end(); return; }
    response.on("error", () => {});
    try {
      const at = Number(url.port) || 80, { socket, proxy } = await open("http", url.hostname, at);
      if (response.destroyed) { socket.destroy(); return; }
      const { "proxy-connection": _, "proxy-authorization": __, ...headers } = request.headers;
      const upstream = http.request({
        createConnection: () => socket, method: request.method, path: proxy ? url.href : url.pathname + url.search,
        headers: { ...headers, connection: "close", ...(proxy ? auth(proxy) : {}) },
      }, answer => {
        response.writeHead(answer.statusCode ?? 502, answer.statusMessage, answer.headers);
        answer.pipe(response);
        answer.on("error", () => response.destroy());
      });
      upstream.on("error", () => { if (response.headersSent) response.destroy(); else response.writeHead(502).end(); });
      response.on("close", () => upstream.destroy());
      request.pipe(upstream);
    } catch { if (!response.destroyed) response.writeHead(502).end(); }
  });

  server.on("connect", async (request: IncomingMessage, client: Duplex, early: Buffer) => {
    client.on("error", () => client.destroy());
    const target = URL.parse(`tcp://${request.url}`), at = Number(target?.port);
    if (!target?.hostname || !at) { client.end("HTTP/1.1 400 Bad Request\r\n\r\n"); return; }
    try {
      const { socket, proxy } = await open("https", target.hostname, at);
      socket.on("error", () => client.destroy());
      socket.on("close", () => client.destroy());
      client.on("close", () => socket.destroy());
      if (client.destroyed) { socket.destroy(); return; }
      // 有上级代理时，它的应答原样交给客户端，成败都由客户端判断。
      if (proxy) {
        const extra = Object.entries(auth(proxy)).map(([key, value]) => `${key}: ${value}\r\n`).join("");
        socket.write(`CONNECT ${request.url} HTTP/1.1\r\nHost: ${request.url}\r\n${extra}\r\n`);
      } else client.write("HTTP/1.1 200 Connection Established\r\n\r\n");
      if (early.length) socket.write(early);
      (client as Socket).setNoDelay(true);
      client.pipe(socket);
      socket.pipe(client);
    } catch { client.end("HTTP/1.1 502 Bad Gateway\r\n\r\n"); }
  });
  server.on("clientError", (_error, socket) => socket.destroy());

  let bound = port;
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => { server.off("error", reject); resolve(); });
  });
  bound = (server.address() as net.AddressInfo).port;
  return { port: bound, close: () => { server.close(); server.closeAllConnections(); } };
}
