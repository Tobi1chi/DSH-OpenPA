#!/usr/bin/env node
// pa recycle | memory-init | memory-import | start | stop | restart | status | url | logs | doctor | browser | autostart | pair <码> | login [服务商] | logout <服务商> | mail … | sense status | dream | digest
import { spawn, spawnSync } from "node:child_process";
import { chmodSync, closeSync, copyFileSync, existsSync, lstatSync, mkdirSync, openSync, readFileSync, readlinkSync, realpathSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { requestJob } from "../packages/shell/src/job-requests.ts";
import { consoleTerminal, requestLogin } from "../packages/shell/src/login.ts";
import { currentRoute, describe } from "../packages/shell/src/proxy.ts";
const root = resolve(import.meta.dirname, ".."), run = resolve(process.env.PA_RUN ?? join(root, "run"));
const home = join(run, "home"), data = join(run, "data"), profile = join(home, "profiles/pa"), pidFile = join(run, "pa.pid"), log = join(run, "pa.log");
const [cmd = "status", ...rest] = process.argv.slice(2);
const bin = name => join(root, "node_modules/.bin", name);
// Module CLIs are plain .js files whose exec bit can get lost in packaging, so run them through node.
const cli = (name, args, opts) => {
  const r = spawnSync(process.execPath, [bin(name), ...args], opts);
  if (r.error) console.error(`${name} 没跑起来：${r.error.message}`);
  return r.status ?? 1;
};

// 主 PA 的口吻：运行目录下的 persona.md（或 PA_PERSONA_FILE 指的文件），没有就用默认口吻。
const readPersona = file => existsSync(file) ? readFileSync(file, "utf8").trim() : "";

const proxyKeys = ["http_proxy", "https_proxy", "all_proxy", "HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY"];
// 系统环境原来的代理。PA 自己的 Shell 里再运行 pa 时，环境变量已经指向转发口，所以沿用第一次记下的。
function systemProxy({ env: e } = process) {
  const all = e.all_proxy || e.ALL_PROXY;
  return e.PA_PROXY_SYSTEM ?? JSON.stringify({
    http: e.http_proxy || e.HTTP_PROXY || all, https: e.https_proxy || e.HTTPS_PROXY || all, skip: e.no_proxy || e.NO_PROXY,
  });
}
const listens = port => new Promise(done => {
  const probe = createServer().once("error", () => done(0));
  probe.listen(port, "127.0.0.1", () => { const { port: got } = probe.address(); probe.close(() => done(got)); });
});
// 让 PA 和它的子进程都走转发口。返回启动 DSH 要加的参数。
async function followProxy(e) {
  delete e.PA_PROXY_OWNER;
  if (e.PA_PROXY_PINNED) { delete e.PA_PROXY_PORT; return []; }
  const port = await listens(Number(e.PA_PROXY_PORT) || 8768) || await listens(0);
  for (const key of proxyKeys) e[key] = `http://127.0.0.1:${port}`;
  e.no_proxy = e.NO_PROXY = [...new Set([...e.no_proxy.split(","), "127.0.0.1", "localhost", "::1"])].join(",");
  e.PA_PROXY_PORT = String(port); e.NODE_USE_ENV_PROXY = "1";
  return ["--import", pathToFileURL(join(root, "packages/shell/src/proxy-hook.ts")).href];
}

function env({ readOnly = false } = {}) {
  const out = { ...process.env }, own = {}, file = process.env.PA_ENV ?? join(root, ".env");
  if (existsSync(file)) {
    if (!readOnly) chmodSync(file, 0o600);
    for (const line of readFileSync(file, "utf8").split("\n")) {
      const m = /^\s*([A-Za-z_]\w*)\s*=\s*(.*?)\s*$/.exec(line);
      if (m?.[2]) out[m[1]] = own[m[1]] = m[2].replace(/^(["'])(.*)\1$/, "$2");
    }
  }
  // .env 手写的代理最优先，direct 表示一律直连。没写就由 start 开转发口，跟随本机 Clash 或系统默认。
  const pinned = own.https_proxy || own.HTTPS_PROXY || "";
  if (pinned === "direct") for (const key of proxyKeys) delete out[key];
  else if (pinned) out.https_proxy = out.HTTPS_PROXY = pinned;
  const flash = "deepseek-official/deepseek-flash", terra = "openai/gpt-6.1-terra";
  const proxy = out.https_proxy || out.HTTPS_PROXY;
  const local = [out.PA_EMBED_URL, out.PA_RERANK_URL].filter(Boolean).map(u => new URL(u).hostname); // 本地模型不走代理
  const no_proxy = [...new Set([...(out.no_proxy || "127.0.0.1,localhost,api.deepseek.com").split(","), ...local])].join(",");
  const fallback = out.DEEPSEEK_API_KEY ? flash : terra;
  const models = {
    PA_MAIN_MODEL: out.PA_MAIN_MODEL || fallback, PA_BROWSER_MODEL: out.PA_BROWSER_MODEL || (out.OPENAI_API_KEY ? terra : flash),
    PA_CODING_MODEL: out.PA_CODING_MODEL || (out.OPENAI_API_KEY ? terra : flash),
    PA_HEARTBEAT_MODEL: out.PA_HEARTBEAT_MODEL || "", PA_VOICE_FORK_MODEL: out.PA_VOICE_FORK_MODEL || "",
    PA_BACKGROUND_MODEL: out.PA_BACKGROUND_MODEL || "", PA_WATCH_MODEL: out.PA_WATCH_MODEL || "", PA_RECALL_MODEL: out.PA_RECALL_MODEL || "", PA_DREAM_MODEL: out.PA_DREAM_MODEL || out.PA_MAIN_MODEL || fallback,
  };
  // 模型写成「服务商/模型」。除 DeepSeek 直连和带 key 的 openai 外，其余服务商都走 pi-ai 的目录路由，
  // 凭据用 pa login 登录（比如 openai-codex 走 ChatGPT 订阅）。PA_PI_PROVIDERS 可以再额外开几条。
  const routes = [...Object.values(models).map(m => m.split("/")[0]), ...(out.PA_PI_PROVIDERS ?? "").split(",")]
    .map(id => id.trim()).filter(id => id && id !== "deepseek-official" && !(id === "openai" && out.OPENAI_API_KEY));
  return {
    ...out, TZ: "Asia/Shanghai", DSH_HOME: home, DSH_TELEMETRY_DISABLED: "1",
    ...(proxy ? { https_proxy: proxy, NODE_USE_ENV_PROXY: "1" } : {}), no_proxy,
    PA_PROXY_PINNED: pinned, PA_PROXY_SYSTEM: systemProxy(),
    PA_DATA_DIR: data, PA_WORKSPACE: join(data, "workspace"), PA_PAIR_COMMAND: `${join(root, "bin/pa")} pair`, PA_MAIL_DIR: join(data, "pa-mail"),
    PA_REMOTE_DSH_UPSTREAM: out.PA_REMOTE_DSH_UPSTREAM || `http://127.0.0.1:${out.PA_PORT || "8765"}`,
    PA_MEMORY_DB: join(data, "pa-mem/mem.db"), PA_DAYLOG_DIR: join(data, "pa-mem/daylog"),
    PA_RECENT_DIALOGUE_READERS: "",
    PA_PERSONA: readPersona(out.PA_PERSONA_FILE ?? join(run, "persona.md")),
    ...models, PA_DREAM_EXPLICIT: out.PA_DREAM_MODEL ? "1" : "0", PA_PI_ROUTES: [...new Set(routes)].join(","),
    PA_CHAT_PROVIDER: "openai", PA_CHAT_MODEL: out.PA_CHAT_MODEL || "deepseek-flash",
    PA_CHAT_URL: out.PA_CHAT_URL || "https://api.deepseek.com/chat/completions",
    PA_CHAT_API_KEY: out.PA_CHAT_API_KEY || out.DEEPSEEK_API_KEY || "",
  };
}
const bundles = ["@pa-app/fork", "@pa-mem/dsh", "@pa-agentmsg/dsh", "@pa-imgateway/dsh", "@pa-imgateway/feishu", "@pa-imgateway/telegram", "@pa-imgateway/app", "@pa-remote/dsh", "@pa-voice/dsh", "@pa-browser/dsh", "@pa-sense/dsh", "@pa-mail/dsh", "@pa-policy/dsh", "@pa-agenda/dsh", "@pa-ui/dsh", "@pa-app/shell"];
// DSH edits providers.<route> on the raw config. Keep this map free of !!js
// expressions and below cordis.patch.yml so web settings survive restarts.
async function providerBundle(e) {
  const providers = Object.fromEntries(e.PA_PI_ROUTES.split(",").filter(Boolean).map(id => [id, {}]));
  if (providers["openai-codex"]) {
    // An explicit pi-ai models list replaces the catalog. Keep the installed IDs
    // and defer to native metadata as soon as the catalog knows Astra 6.3.
    const { getBuiltinModels } = await import("@earendil-works/pi-ai/providers/all");
    const models = getBuiltinModels("openai-codex").map(({ id }) => ({ id }));
    if (!models.some(m => m.id === "gpt-6.3-astra")) {
      providers["openai-codex"].models = [...models, {
        id: "gpt-6.3-astra", name: "GPT-6.3 Astra", contextWindow: 272000, input: ["text", "image"],
        reasoningEfforts: { low: "low", medium: "medium", high: "high", xhigh: "xhigh", max: "max" },
      }];
    }
  }
  if (e.PA_CODEX_MODELS && !providers["openai-codex"]?.models) providers["openai-codex"] = { models: JSON.parse(e.PA_CODEX_MODELS) };

  if (e.OPENAI_API_KEY) providers.openai = {
    apiKeyEnv: "OPENAI_API_KEY", api: "openai-responses",
    baseURL: e.PA_OPENAI_BASE || "https://api.openai.com/v1", reasoning: e.PA_OPENAI_EFFORT || "medium",
    models: ["gpt-6.1-terra", "gpt-6.2-sol", "gpt-6-luna"].map(id => ({
      id, contextWindow: 400000, maxTokens: 16384, input: ["text", "image"],
      reasoningEfforts: { low: "low", medium: "medium", high: "high" },
    })),
  };
  const dir = join(profile, "pa-providers");
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  writeFileSync(join(dir, "package.json"), JSON.stringify({
    name: "pa-providers", private: true, dsh: { bundle: { patch: "./cordis.patch.yml" } },
  }));
  writeFileSync(join(dir, "cordis.patch.yml"), JSON.stringify([{ id: "llm-pi-ai", config: { providers } }], null, 2), { mode: 0o600 });
  return "./pa-providers";
}

async function setup(e = env()) {
  const nm = join(profile, "node_modules"), target = join(root, "node_modules");
  const nmStat = lstatSync(nm, { throwIfNoEntry: false });
  if (nmStat && !nmStat.isSymbolicLink()) {
    console.error(`${nm} 已存在且不是软链接。请先移走或删除它，再重试。`);
    process.exit(1);
  }
  for (const d of [profile, join(data, "pa-mem"), join(data, "pa-mail"), join(data, "workspace")]) mkdirSync(d, { recursive: true, mode: 0o700 });
  const channel = name => existsSync(join(data, "pa-imgateway", name, "config.json"));
  const voiceProvider = e.PA_VOICE_PROVIDER;
  const off = new Set((process.env.PA_OFF ?? "").split(",").filter(Boolean));
  const hasRemote = existsSync(join(root, "node_modules", "@pa-remote/dsh")) && !off.has("@pa-remote/dsh");
  const use = bundles.filter(b => existsSync(join(root, "node_modules", b)) && !off.has(b)
    && (!["@pa-imgateway/feishu", "@pa-imgateway/telegram"].includes(b) || channel(b.split("/")[1]))
    && (b !== "@pa-imgateway/app" || channel("app") || hasRemote)
    && (b !== "@pa-voice/dsh" || voiceProvider));
  if (use.includes("@pa-app/shell")) use.push(await providerBundle(e));
  if (e.PA_MANAGEMENT_POLICY && use.includes("@pa-app/shell")) {
    const { managedBundles } = await import("../packages/shell/src/managed-store.ts");
    use.push(...managedBundles(e.PA_MANAGEMENT_POLICY, data, profile, off));
  }
  if (process.env.PA_TEST_BUNDLE) use.push(process.env.PA_TEST_BUNDLE);
  writeFileSync(join(profile, "package.json"), JSON.stringify({ name: "pa", private: true, dependencies: {}, dsh: { profile: { bundles: ["@deepseek-ai/dsh-base", "@deepseek-ai/dsh-web-app", ...use] } } }, null, 2));
  writeFileSync(join(profile, "cordis.yml"), "[]\n");
  // 发行配置 profile/cordis.patch.yml 由 @pa-app/shell 作为 bundle 层加载；profile 自己的 patch 是用户层，
  // 网页设置写在这里，启动不再覆盖。旧版把发行配置整份复制进来，认出来就换成空用户层。
  const userPatch = join(profile, "cordis.patch.yml");
  if (!existsSync(userPatch) || readFileSync(userPatch, "utf8").startsWith("# PA 组装。")) writeFileSync(userPatch, "# 网页设置写在这里，覆盖发行配置。\n[]\n");
  if (nmStat?.isSymbolicLink()) {
    const same = existsSync(nm) && existsSync(target)
      ? realpathSync(nm) === realpathSync(target)
      : resolve(profile, readlinkSync(nm)) === target;
    if (!same) {
      unlinkSync(nm);
      symlinkSync(target, nm);
    }
  } else {
    symlinkSync(target, nm);
  }
  if (!existsSync(join(root, ".env")) && !process.env.PA_ENV) copyFileSync(join(root, "env.example"), join(root, ".env"));
  return use;
}
// 机器重启后 pid 可能已是别的进程，核对命令行
const alive = () => { try { const pid = Number(readFileSync(pidFile, "utf8")); return /--profile pa\b/.test(spawnSync("ps", ["-o", "command=", "-p", String(pid)], { encoding: "utf8" }).stdout) ? pid : 0; } catch { return 0; } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
// 打印的网址带一次性口令，只从日志最后一次启动里取
const url = () => existsSync(log) ? /dsh web: (\S+)/.exec(readFileSync(log, "utf8").split("=== start").at(-1))?.[1] : undefined;
// Main 只有 CLI 一种工具入口。在停旧进程和写运行目录之前检查。
function checkHost() {
  const problem = process.platform === "win32" ? "原生 Windows 不受支持。请在 WSL 中安装并运行 OpenPA。"
    : env({ readOnly: true }).PA_TOOL_MODE === "legacy" ? "legacy 工具模式已取消。请从 .env 或启动环境中删除 PA_TOOL_MODE，再重试。" : "";
  if (!problem) return;
  console.error(problem);
  process.exit(1);
}
async function start() {
  checkHost();
  if (alive()) return console.log("已经在运行", url() ?? "");
  if (!existsSync(bin("dsh"))) {
    console.error(`找不到 ${bin("dsh")}。请在 ${root} 运行 npm install --ignore-scripts && npm run build，再重试。`);
    process.exit(1);
  }
  const e = env(), use = await setup(e);
  if (!e.DEEPSEEK_API_KEY && !e.OPENAI_API_KEY) { console.error(`先在 ${join(root, ".env")} 里填 DEEPSEEK_API_KEY`); process.exit(1); }
  const fd = openSync(log, "a", 0o600);
  writeFileSync(fd, `=== start ${new Date().toISOString()}\n`);
  const debug = e.PA_LOG_LEVEL === "debug" && e.PA_PI_ROUTES.split(",").includes("openai-codex");
  const preload = [...await followProxy(e), ...(debug ? ["--import", pathToFileURL(join(root,"packages/fork/src/provider-hook.mjs")).href] : [])];
  const child = spawn(process.execPath, [...preload, bin("dsh"), "--profile", "pa", "--no-open", "--port", e.PA_PORT || "8765", ...rest], { cwd: join(data, "workspace"), env: e, detached: true, stdio: ["ignore", fd, fd] });
  closeSync(fd);
  child.once("error", error => { console.error(`DSH 启动失败：${error.message}`); process.exit(1); });
  if (child.pid === undefined) return;
  child.unref(); writeFileSync(pidFile, String(child.pid));
  for (let i = 0; i < 120; i++) { await sleep(500); if (url()) break; if (!alive()) break; }
  if (!alive() || !url()) { console.error("没起来，看", log); process.exit(1); }
  console.log("模块", use.map(u => u.replace(/^@(pa-)?/, "").replace(/\/dsh$/, "")).join("、"));
  console.log("打开", url());
}
async function stop() {
  const pid = alive();
  if (!pid) { rmSync(pidFile, { force: true }); return console.log("没在运行"); }
  process.kill(pid, "SIGTERM");
  for (let i = 0; i < 40 && alive(); i++) await sleep(250);
  if (alive()) process.kill(pid, "SIGKILL");
  rmSync(pidFile, { force: true }); console.log("已停");
}
async function doctor() {
  if (!process.env.PA_DOCTOR) { // 换个进程，让代理设置生效
    const e = env();
    if (e.PA_PROXY_PINNED) e.PA_DOCTOR = e.PA_PROXY_PINNED === "direct" ? "直连（.env）" : `${URL.parse(e.https_proxy)?.host || "已手动指定"}（.env）`;
    else {
      const now = await currentRoute(JSON.parse(e.PA_PROXY_SYSTEM));
      for (const key of proxyKeys) delete e[key];
      if (now.http) e.http_proxy = e.HTTP_PROXY = now.http.href;
      if (now.https) e.https_proxy = e.HTTPS_PROXY = now.https.href;
      e.NODE_USE_ENV_PROXY = "1"; e.PA_DOCTOR = describe(now);
    }
    process.exit(spawnSync(process.execPath, [process.argv[1], "doctor"], { env: { ...e, PA_RUN: run }, stdio: "inherit" }).status ?? 1);
  }
  const e = env(), say = (ok, what, hint = "") => console.log(`${ok ? "好" : "缺"}  ${what}${ok || !hint ? "" : `。${hint}`}`);
  const post = async (url, body, headers = {}) => { try { return (await fetch(url, { method: "POST", signal: AbortSignal.timeout(20000), headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) })).status; } catch (x) { return String(x.cause?.code ?? x.name); } };
  say(true, `代理 ${process.env.PA_DOCTOR}`);
  say(e.DEEPSEEK_API_KEY, "DeepSeek key", `填到 ${join(root, ".env")}`);
  if (e.DEEPSEEK_API_KEY) { const r = await post(e.PA_CHAT_URL, { model: e.PA_CHAT_MODEL, max_tokens: 1, messages: [{ role: "user", content: "hi" }] }, { authorization: `Bearer ${e.PA_CHAT_API_KEY}` }); say(r === 200, `DeepSeek 能连上`, `返回 ${r}`); }
  say(e.OPENAI_API_KEY, "OpenAI key（选填）", "没填就全部用 DeepSeek");
  if (e.OPENAI_API_KEY) { const r = await post(`${e.PA_OPENAI_BASE || "https://api.openai.com/v1"}/responses`, { model: "gpt-6.1-terra", input: "hi", max_output_tokens: 16 }, { authorization: `Bearer ${e.OPENAI_API_KEY}` }); say(r === 200, "OpenAI 能连上", `返回 ${r}`); }
  if (e.PA_EMBED_URL) { const r = await post(e.PA_EMBED_URL, { model: e.PA_EMBED_MODEL, input: ["hi"] }); say(r === 200, "向量模型", `返回 ${r}`); } else say(false, "向量模型（选填）", "没填就只做关键词检索");
  if (e.PA_RERANK_URL) { const r = await post(e.PA_RERANK_URL, { model: e.PA_RERANK_MODEL, query: "a", documents: ["b"] }); say(r === 200, "重排模型", `返回 ${r}`); }
  const saved = join(profile, "cordis.patch.yml");
  say(e.PA_TOOL_MODE !== "legacy" && !(existsSync(saved) && /^\s*["']?toolMode["']?\s*:(?!.*win32).*legacy/m.test(readFileSync(saved, "utf8"))),
    "工具入口 CLI", `legacy 已取消。删除 .env 里的 PA_TOOL_MODE，以及 ${saved} 中 pa-shell 的 toolMode`);
  let chrome = false; try { const c = JSON.parse(readFileSync(join(data, "pa-browser/config.json"), "utf8")); chrome = (await fetch(`http://127.0.0.1:${c.cdpPort ?? 47831}/json/version`)).ok; } catch { try { chrome = (await fetch("http://127.0.0.1:47831/json/version")).ok; } catch {} }
  say(chrome, "浏览器", process.platform === "linux" ? "装好 Chrome、TigerVNC、noVNC 后运行 pa browser" : "仅支持 Linux");
  say(existsSync(join(data, "pa-imgateway/feishu/config.json")), "飞书（选填）", "见 README");
}
function requireLinux(command) {
  if (process.platform === "linux") return;
  console.error(`pa ${command} 依赖 systemd，仅支持 Linux。`);
  process.exit(1);
}
function systemctl(...args) {
  const result = spawnSync("systemctl", ["--user", ...args], { stdio: "inherit" });
  if (result.status === 0) return;
  console.error(`systemctl --user ${args.join(" ")} 失败：${result.error?.message ?? result.signal ?? `退出码 ${result.status}`}`);
  process.exit(result.status ?? 1);
}
function browser() {
  requireLinux("browser");
  const code = cli("pa-browser", ["install", "--data-dir", join(data, "pa-browser")], { env: env(), stdio: "inherit" });
  if (code) process.exit(code);
  systemctl("daemon-reload");
  systemctl("enable", "--now", "pa-browser-chrome.service", "pa-browser-view.service");
}
// 开机自启：开机时跑一次 pa start
function autostart() {
  requireLinux("autostart");
  const dir = process.env.PA_UNIT_DIR ?? join(homedir(), ".config/systemd/user"), me = join(root, "bin/pa");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "pa.service"), `[Unit]\nDescription=Personal Agent\nAfter=network-online.target\n[Service]\nType=oneshot\nRemainAfterExit=yes\nEnvironment="PATH=${process.env.PATH}" "PA_RUN=${run}"${process.env.PA_ENV ? ` "PA_ENV=${process.env.PA_ENV}"` : ""}\nExecStart="${me}" start\nExecStop="${me}" stop\n[Install]\nWantedBy=default.target\n`);
  systemctl("daemon-reload");
  systemctl("enable", ...(process.env.PA_UNIT_DIR ? ["--runtime"] : []), "--now", "pa.service");
}
async function job(name) {
  try {
    const pid = existsSync(pidFile) ? Number(readFileSync(pidFile, "utf8")) : 0;
    const running = () => {
      if (!Number.isSafeInteger(pid) || pid <= 0) return false;
      try { process.kill(pid, 0); return true; } catch { return false; }
    };
    if (!running()) throw new Error("PA 没在运行。");
    const result = await requestJob(data, pid, name, running);
    console.log(JSON.stringify(result));
    if (!result.ok || result.status !== "done") process.exitCode = 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
// 登录模型服务商：pa login 列出能登录的，pa login openai-codex 走 ChatGPT 订阅。
async function login(request) {
  const terminal = consoleTerminal();
  process.exitCode = await requestLogin(data, request, terminal);
  terminal.close();
}
const commands = {
  routes: () => {
    const e=env();
    const background=e.PA_BACKGROUND_MODEL||e.PA_MAIN_MODEL;
    console.log(JSON.stringify({
      main:e.PA_MAIN_MODEL, mainEffort:e.PA_MAIN_EFFORT, background,
      recall:e.PA_RECALL_MODEL||background, watch:e.PA_WATCH_MODEL||background,
      heartbeat:e.PA_HEARTBEAT_MODEL||e.PA_MAIN_MODEL, voice:e.PA_VOICE_FORK_MODEL||e.PA_MAIN_MODEL,
      dream:e.PA_DREAM_EXPLICIT==="1" ? e.PA_DREAM_MODEL : e.PA_MAIN_MODEL,
      browser:e.PA_BROWSER_MODEL, coding:e.PA_CODING_MODEL, pi:e.PA_PI_ROUTES,
    },null,2));
  },
  trace: async () => (await import("../packages/fork/src/trace.ts")).inspectTrace(data,rest),
  async recycle() {
    try {
      const { recycleCommand } = await import("../packages/shell/src/recycle.ts");
      console.log(JSON.stringify(recycleCommand(data, rest), null, 2));
    } catch (error) { console.error(error.message); process.exitCode = 1; }
  },
  async "memory-import"() {
    const { importMemory } = await import("./memory-import.mjs");
    try { importMemory(rest, env, alive); }
    catch (error) { console.error(error.message); process.exitCode = 1; }
  },
  async "memory-init"() {
    const { PaMemory } = await import("@pa-mem/core");
    const dbPath = join(data, "pa-mem/mem.db");
    if (existsSync(dbPath)) throw new Error("目标库已存在，请选择新的 PA_RUN。");
    const memory = new PaMemory({ dbPath });
    console.log("忆灵已初始化", memory.layers.versions());
    memory.close();
  },
  doctor, browser, autostart,
  setup: async () => console.log("模块", (await setup()).join(" ")), start, stop, restart: async () => { checkHost(); await stop(); await start(); },
  status: () => console.log(alive() ? `运行中 ${url() ?? ""}` : "没在运行"), url: () => console.log(url() ?? "没在运行"),
  logs: () => spawnSync("tail", ["-n", "100", "-f", log], { stdio: "inherit" }),
  dream: () => job("dream"), digest: () => job("digest"),
  login: () => login(rest[0] ? { op: "login", target: rest[0], ...(rest[1] ? { method: rest[1] } : {}) } : { op: "list" }),
  logout: () => {
    if (rest[0]) return login({ op: "logout", target: rest[0] });
    console.log("pa logout <服务商>");
    process.exit(2);
  },
  pair: () => process.exit(cli("pa-imgateway", ["--data-dir", data, rest.length ? "pair" : "pairs", ...rest], { env: env(), stdio: "inherit" })),
  mail: () => process.exit(cli("pa-mail", rest, { env: env(), stdio: "inherit" })),
  sense: () => process.exit(cli("pa-sense", rest.length ? rest : ["status"],
    { env: { ...process.env, PA_DATA_DIR: data }, stdio: "inherit" })),
  dump: () => process.exit(spawnSync(bin("dsh"), ["--profile", "pa", "--dump-config"], { env: env(), stdio: "inherit" }).status ?? 1),
};
if (!commands[cmd]) { console.log("pa routes | trace | recycle | memory-init | memory-import | start | stop | restart | status | url | logs | doctor | browser | autostart | pair <码> | login [服务商] | logout <服务商> | mail … | sense status | dream | digest"); process.exit(2); }
await commands[cmd]();
