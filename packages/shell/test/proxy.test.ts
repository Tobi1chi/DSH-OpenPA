import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempDisposableSync, writeFileSync } from "node:fs";
import http from "node:http";
import net, { type AddressInfo, type Server } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test, { type TestContext } from "node:test";
import { currentRoute, describe, desktopRoute, envRoute, serve, skips, type Route } from "../src/proxy.ts";

const root = resolve(import.meta.dirname, "../../..");
const listen = (t: TestContext, server: Server) => new Promise<number>(done => {
  t.after(() => { server.close(); (server as http.Server).closeAllConnections?.(); });
  server.listen(0, "127.0.0.1", () => done((server.address() as AddressInfo).port));
});
/** 假的上级代理：记下被要求连哪里，隧道里回自己的名字。 */
async function upstream(t: TestContext, name: string) {
  const asked: string[] = [], logins: (string | undefined)[] = [];
  const server = http.createServer((request, response) => { asked.push(request.url ?? ""); response.end(name); });
  server.on("connect", (request, socket) => {
    asked.push(request.url ?? ""); logins.push(request.headers["proxy-authorization"]);
    socket.on("error", () => {});
    socket.write("HTTP/1.1 200 OK\r\n\r\n");
    socket.once("data", () => socket.end(name));
  });
  const port = await listen(t, server);
  return { asked, logins, port, close: () => { server.close(); server.closeAllConnections(); } };
}
const via = (port: number, login = ""): Route => envRoute({ http: `http://${login}127.0.0.1:${port}`, https: `http://${login}127.0.0.1:${port}` });
/** 经转发口开隧道，返回状态行和对面说的话。 */
const tunnel = (port: number, target: string) => new Promise<{ status: string; body: string }>((done, fail) => {
  let text = "", sent = false;
  const socket = net.connect(port, "127.0.0.1", () => socket.write(`CONNECT ${target} HTTP/1.1\r\nHost: ${target}\r\n\r\n`));
  socket.on("data", chunk => { text += chunk; if (!sent && / 200 /.test(text)) { sent = true; socket.write("hi"); } });
  socket.on("error", fail);
  socket.on("close", () => { const [head, ...rest] = text.split("\r\n\r\n"); done({ status: head.split("\r\n")[0], body: rest.join("\r\n\r\n") }); });
});

test("运行中换代理，新连接跟着换；代理要登录时带上账号", async t => {
  const a = await upstream(t, "A"), b = await upstream(t, "B"), lines: string[] = [];
  let now = via(a.port);
  const forward = await serve(0, async () => now, line => lines.push(line), 0);
  t.after(() => forward.close());
  assert.equal((await tunnel(forward.port, "model.invalid:443")).body, "A");
  now = via(b.port, "user:p%40ss@");
  assert.equal((await tunnel(forward.port, "model.invalid:443")).body, "B");
  assert.deepEqual([a.asked, b.asked], [["model.invalid:443"], ["model.invalid:443"]]);
  assert.equal(b.logins[0], `Basic ${Buffer.from("user:p@ss").toString("base64")}`);
  assert.equal(lines.length, 2);
  assert.ok(lines.every(line => !line.includes("ss@") && !line.includes("user")), "日志不能带账号");
});

test("普通 http 请求交给代理，局域网和例外名单直连", async t => {
  const a = await upstream(t, "A"), site = http.createServer((request, response) => request.pipe(response));
  const at = await listen(t, site);
  const forward = await serve(0, async () => via(a.port), undefined, 0);
  t.after(() => forward.close());
  const ask = (url: string, body?: string) => new Promise<string>((done, fail) => {
    const request = http.request({ host: "127.0.0.1", port: forward.port, path: url, method: body ? "POST" : "GET" }, async response => done((await response.toArray()).join("")));
    request.on("error", fail).end(body);
  });
  assert.equal(await ask("http://site.invalid/a?b=1"), "A");
  assert.deepEqual(a.asked, ["http://site.invalid/a?b=1"]);
  assert.equal(await ask(`http://127.0.0.1:${at}/`, "本机"), "本机");
  assert.equal(a.asked.length, 1);
});

test("选中的代理断了就重看设置，没变时报错而不直连", async t => {
  const dead = await upstream(t, "X"), b = await upstream(t, "B"), site = net.createServer(socket => socket.end("direct"));
  await listen(t, site);
  dead.close();
  const answers = [via(dead.port), via(b.port)];
  const moved = await serve(0, async () => answers.shift() ?? via(b.port), undefined, 60_000);
  t.after(() => moved.close());
  assert.equal((await tunnel(moved.port, "model.invalid:443")).body, "B");
  const stuck = await serve(0, async () => via(dead.port), undefined, 0);
  t.after(() => stuck.close());
  assert.match((await tunnel(stuck.port, "model.invalid:443")).status, / 502 /);
});

test("系统代理指回转发口时不绕圈", async t => {
  let port = 0, asked = 0;
  const forward = await serve(0, async () => { asked++; return via(port); }, undefined, 0);
  t.after(() => forward.close());
  port = forward.port;
  const site = net.createServer(socket => { socket.on("error", () => {}); socket.once("data", () => socket.end("direct")); });
  const at = await listen(t, site);
  assert.equal((await tunnel(forward.port, `127.0.0.1:${at}`)).body, "direct");
  await tunnel(forward.port, "model.invalid:443"); // 直连的结果看本机 DNS，这里只查有没有反复连自己
  assert.equal(asked, 2);
});

test("桌面设置：手动、关闭、从没设过、自动和只有 SOCKS", () => {
  const manual = "[/]\nignore-hosts=['localhost', '192.168.5.0/24', '*.home.arpa']\nmode='manual'\n\n[http]\nenabled=false\nhost='192.168.5.2'\nport=7893\n\n[https]\nhost='192.168.5.2'\nport=7894\n";
  const route = desktopRoute(manual);
  assert.equal(route?.https?.host, "192.168.5.2:7894");
  assert.equal(route?.http?.host, "192.168.5.2:7893");
  assert.deepEqual(route?.skip, ["localhost", "192.168.5.0/24", "*.home.arpa"]);
  assert.equal(describe(desktopRoute("[/]\nmode='none'\n\n[https]\nhost='x'\nport=1\n") as Route), "直连（桌面设置）");
  for (const dump of ["", "[https]\nhost='x'\nport=1\n", "[/]\nautoconfig-url='http://x/pac'\nmode='auto'\n", "[/]\nmode='manual'\n\n[socks]\nhost='x'\nport=1\n"]) {
    assert.equal(desktopRoute(dump), undefined);
  }
});

test("从 GNOME 代理设置实际所在的路径读取", { skip: process.platform !== "linux" }, async t => {
  using dir = mkdtempDisposableSync(join(tmpdir(), "pa-dconf-"));
  writeFileSync(join(dir.path, "dconf"), "#!/bin/sh\n[ \"$1 $2\" = 'dump /system/proxy/' ] && printf \"[/]\\nmode='manual'\\n\\n[https]\\nhost='10.7.7.7'\\nport=3\\n\"\n");
  chmodSync(join(dir.path, "dconf"), 0o755);
  const path = process.env.PATH;
  t.after(() => { process.env.PATH = path; });
  process.env.PATH = `${dir.path}:${path}`;
  const route = await currentRoute({ https: "http://10.9.9.9:1" });
  if (route.from === "clash") return t.skip("这台机器正在运行 Clash");
  assert.equal(describe(route), "http://10.7.7.7:3（桌面设置）");
});

test("例外名单", () => {
  const rules = ["*.home.arpa", ".corp.test", "100.64.0.0/10", "exact.test:8443", "::ffff"];
  for (const host of ["localhost", "127.0.0.9", "[::1]", "192.168.5.25", "10.1.2.3", "a.home.arpa", "home.arpa", "x.corp.test", "100.100.1.1"]) assert.ok(skips(host, 443, rules), host);
  for (const host of ["8.8.8.8", "home.arpa.evil.test", "notcorp.test", "exact.test", "172.32.0.1", "[2001:db8::1]"]) assert.ok(!skips(host, 443, rules), host);
  assert.ok(skips("exact.test", 8443, rules));
  assert.ok(skips("anything.test", 443, ["*"]));
});

test("本机 Clash 优先于系统默认，退出后回到默认", { skip: process.platform !== "linux" }, async t => {
  // 改名成 mihomo 的子进程：先答应 CONNECT，再另开一个不是代理的端口。
  const child = spawn(process.execPath, ["-e", `
    require("fs").writeFileSync("/proc/self/comm", "mihomo");
    const net = require("net"), open = answer => new Promise(r => { const s = net.createServer(c => { c.on("error", () => {}); c.once("data", () => c.end(answer)); }); s.listen(0, "127.0.0.1", () => r(s.address().port)); });
    (async () => { await open("HTTP/1.1 404 Not Found\\r\\n\\r\\n"); console.log(await open("HTTP/1.1 200 Connection established\\r\\n\\r\\n")); })();`]);
  t.after(() => child.kill());
  const port = Number(await new Promise(done => child.stdout.once("data", data => done(String(data)))));
  const system = { https: "http://10.9.9.9:1" };
  const found = await currentRoute(system);
  assert.equal(found.from, "clash");
  assert.equal(found.https?.host, `127.0.0.1:${port}`);
  const gone = new Promise(done => child.once("exit", done));
  child.kill();
  await gone;
  assert.notEqual((await currentRoute(system)).from, "clash");
});

test("bin/pa 启动时：.env 手写的代理不开转发口，没写就开", { skip: process.platform === "win32" }, t => {
  using dir = mkdtempDisposableSync(join(tmpdir(), "pa-proxy-"));
  const envFile = join(dir.path, ".env"), bin = join(dir.path, "node_modules/.bin"), app = join(dir.path, "bin");
  // 用假的 dsh 顶替，只打印它拿到的环境。
  mkdirSync(bin, { recursive: true }); mkdirSync(app);
  writeFileSync(join(bin, "dsh"), `
    const e = process.env, pick = ["https_proxy", "HTTPS_PROXY", "ALL_PROXY", "NODE_USE_ENV_PROXY", "PA_PROXY_SYSTEM", "PA_PROXY_PINNED", "no_proxy"];
    console.log("SEEN " + JSON.stringify(Object.fromEntries(pick.map(k => [k, e[k]]))));
    require("net").connect(Number(e.PA_PROXY_PORT) || 1, "127.0.0.1").on("connect", () => { console.log("PORT open"); console.log("dsh web: http://x"); }).on("error", () => { console.log("PORT closed"); console.log("dsh web: http://x"); });
    setTimeout(() => {}, 20000);`);
  chmodSync(join(bin, "dsh"), 0o755);
  for (const name of ["pa.mjs"]) spawnSync("cp", [join(root, "bin", name), app]);
  spawnSync("ln", ["-s", join(root, "packages"), join(dir.path, "packages")]);
  const start = (label: string, extra: Record<string, string>) => {
    const run = join(dir.path, label), env = { PATH: process.env.PATH, HOME: dir.path, PA_RUN: run, PA_ENV: envFile, ...extra };
    const result = spawnSync(process.execPath, [join(app, "pa.mjs"), "start"], { env, encoding: "utf8", timeout: 30_000 });
    const log = spawnSync("cat", [join(run, "pa.log")], { encoding: "utf8" }).stdout;
    spawnSync(process.execPath, [join(app, "pa.mjs"), "stop"], { env });
    assert.equal(result.status, 0, result.stderr + log);
    return { log, seen: JSON.parse(/SEEN (.*)/.exec(log)?.[1] ?? "{}") };
  };
  const system = { https_proxy: "http://10.9.9.9:1", HTTPS_PROXY: "http://10.9.9.9:1" };

  writeFileSync(envFile, "DEEPSEEK_API_KEY=fake\nhttps_proxy=http://10.8.8.8:2\n");
  const pinned = start("pinned", system);
  assert.deepEqual([pinned.seen.https_proxy, pinned.seen.HTTPS_PROXY], ["http://10.8.8.8:2", "http://10.8.8.8:2"]);
  assert.match(pinned.log, /PORT closed/);

  writeFileSync(envFile, "DEEPSEEK_API_KEY=fake\nhttps_proxy=direct\n");
  const direct = start("direct", system);
  assert.deepEqual([direct.seen.https_proxy, direct.seen.HTTPS_PROXY], [undefined, undefined]);

  writeFileSync(envFile, "DEEPSEEK_API_KEY=fake\n");
  const follow = start("follow", system);
  assert.match(follow.seen.https_proxy, /^http:\/\/127\.0\.0\.1:\d+$/);
  assert.equal(follow.seen.ALL_PROXY, follow.seen.https_proxy);
  assert.equal(follow.seen.NODE_USE_ENV_PROXY, "1");
  assert.equal(JSON.parse(follow.seen.PA_PROXY_SYSTEM).https, "http://10.9.9.9:1");
  assert.match(follow.seen.no_proxy, /api\.deepseek\.com/);
  assert.match(follow.log, /PORT open/);

  // 在 PA 自己的 Shell 里重启：环境变量已指向转发口，仍要记得系统原来的代理。
  const again = start("again", { ...follow.seen, HTTPS_PROXY: follow.seen.https_proxy, PA_PROXY_OWNER: "1" });
  assert.equal(JSON.parse(again.seen.PA_PROXY_SYSTEM).https, "http://10.9.9.9:1");
  assert.match(again.log, /PORT open/);
  t.diagnostic("四种启动方式都已核对");
});
