import { chmodSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, rmdirSync, unlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, join, resolve } from "node:path";
import { randomUUID } from "node:crypto";

const ENTITY = /^[a-z_]+\.[a-z0-9_]+$/;
const LIGHT = /^light\.[a-z0-9_]+$/;
const ENV_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;
const CONFIG_KEYS = new Set(["url", "entities", "control", "tokenEnv", "enabled", "requestTimeoutMs", "confirmTimeoutMs", "confirmPollMs", "reconnect"]);
const SECRET_KEYS = new Set(["accessToken"]);
const FORBIDDEN_CONFIG_KEYS = new Set(["token", "accessToken", "password", "secret", "authorization", "apiKey"]);

export class ConfigProblem extends Error {
  constructor(message, status = "needs-config") {
    super(message);
    this.name = "ConfigProblem";
    this.status = status;
  }
}

export function dataDirectory(base) {
  return join(base || process.env.PA_DATA_DIR || process.env.DSH_HOME || join(homedir(), ".dsh"), "pa-ha");
}

export function privateDirectory(path) {
  mkdirSync(path, { recursive: true, mode: 0o700 });
  chmodSync(path, 0o700);
}

export function writePrivateJson(path, value) {
  const temp = `${path}.${randomUUID()}.tmp`;
  writeFileSync(temp, `${JSON.stringify(value, null, 2)}\n`, { mode: 0o600, flag: "wx" });
  chmodSync(temp, 0o600);
  renameSync(temp, path);
  chmodSync(path, 0o600);
}

function readObject(path, label) {
  let text;
  try {
    text = readFileSync(path, "utf8");
  } catch (error) {
    if (error?.code === "ENOENT") return { missing: true };
    throw new ConfigProblem(`${label} 无法读取，请检查文件权限。`, "failed");
  }
  let value;
  try {
    value = JSON.parse(text);
  } catch {
    throw new ConfigProblem(`${label} 的 JSON 格式有误。`, "needs-config");
  }
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new ConfigProblem(`${label} 必须是一个 JSON 对象。`, "needs-config");
  return { value };
}

function normalizeUrl(input) {
  if (typeof input !== "string" || !input.trim())
    throw new ConfigProblem("config.json 缺少 url（例如 http://homeassistant.local:8123）。");
  let url;
  try { url = new URL(input.trim()); }
  catch { throw new ConfigProblem("config.json 的 url 不是有效地址。"); }
  if (url.protocol !== "http:" && url.protocol !== "https:")
    throw new ConfigProblem("config.json 的 url 只支持 http:// 或 https://。");
  if (url.username || url.password)
    throw new ConfigProblem("不要把用户名或密码写进 url，请使用访问令牌。");
  if (url.search || url.hash)
    throw new ConfigProblem("config.json 的 url 不应包含查询参数或片段。");
  const path = url.pathname.replace(/\/+$/, "");
  return `${url.origin}${path}`;
}

function entityList(value, field, { required = false, lightsOnly = false } = {}) {
  if (value === undefined) {
    if (required) throw new ConfigProblem(`config.json 缺少 ${field}。`);
    return [];
  }
  if (!Array.isArray(value) || value.some(item => typeof item !== "string"))
    throw new ConfigProblem(`config.json 的 ${field} 必须是实体 ID 字符串数组。`);
  const result = [];
  for (const raw of value) {
    const id = raw.trim();
    if (!ENTITY.test(id)) throw new ConfigProblem(`config.json 的 ${field} 含无效实体 ID：${id.slice(0, 64)}。`);
    if (lightsOnly && !LIGHT.test(id)) throw new ConfigProblem(`config.json 的 ${field} 只允许 light.* 灯实体：${id}。`);
    if (!result.includes(id)) result.push(id);
  }
  if (required && !result.length) throw new ConfigProblem(`config.json 的 ${field} 至少需要一个实体。`);
  return result;
}

function positiveInt(value, fallback, field, min, max) {
  if (value === undefined) return fallback;
  if (!Number.isInteger(value) || value < min || value > max)
    throw new ConfigProblem(`config.json 的 ${field} 须为 ${min} 到 ${max} 的整数。`);
  return value;
}

export function parseHaConfig(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    throw new ConfigProblem("config.json 必须是一个 JSON 对象。");
  for (const key of Object.keys(raw)) {
    if (FORBIDDEN_CONFIG_KEYS.has(key))
      throw new ConfigProblem(`凭据不得写入 config.json（发现 ${key}），请使用 secrets.json 或 tokenEnv。`);
    if (!CONFIG_KEYS.has(key))
      throw new ConfigProblem(`config.json 含未知配置项：${key.slice(0, 40)}。`);
  }
  if (raw.enabled !== undefined && typeof raw.enabled !== "boolean")
    throw new ConfigProblem("config.json 的 enabled 须为布尔值。");
  const config = {
    url: normalizeUrl(raw.url),
    entities: entityList(raw.entities, "entities", { required: true }),
    // "all" exposes every Home Assistant service as a command.
    control: raw.control === "all" ? "all" : entityList(raw.control, "control", { lightsOnly: true }),
    enabled: raw.enabled !== false,
    requestTimeoutMs: positiveInt(raw.requestTimeoutMs, 10_000, "requestTimeoutMs", 500, 120_000),
    confirmTimeoutMs: positiveInt(raw.confirmTimeoutMs, 5_000, "confirmTimeoutMs", 100, 60_000),
    confirmPollMs: positiveInt(raw.confirmPollMs, 150, "confirmPollMs", 10, 5_000),
  };
  for (const id of config.control === "all" ? [] : config.control) {
    if (!config.entities.includes(id))
      throw new ConfigProblem(`config.json 的 control 必须包含在 entities 中：${id}。`);
  }
  if (raw.tokenEnv !== undefined) {
    if (typeof raw.tokenEnv !== "string" || !ENV_NAME.test(raw.tokenEnv))
      throw new ConfigProblem("config.json 的 tokenEnv 须为环境变量名。");
    config.tokenEnv = raw.tokenEnv;
  }
  const reconnect = raw.reconnect;
  if (reconnect !== undefined && (!reconnect || typeof reconnect !== "object" || Array.isArray(reconnect)))
    throw new ConfigProblem("config.json 的 reconnect 须为对象。");
  for (const key of Object.keys(reconnect ?? {})) {
    if (!["minDelayMs", "maxDelayMs"].includes(key))
      throw new ConfigProblem(`config.json 的 reconnect 含未知配置项：${key.slice(0, 40)}。`);
  }
  config.reconnect = {
    minDelayMs: positiveInt(reconnect?.minDelayMs, 1_000, "reconnect.minDelayMs", 10, 300_000),
    maxDelayMs: positiveInt(reconnect?.maxDelayMs, 30_000, "reconnect.maxDelayMs", 10, 300_000),
  };
  if (config.reconnect.maxDelayMs < config.reconnect.minDelayMs)
    throw new ConfigProblem("config.json 的 reconnect.maxDelayMs 不能小于 minDelayMs。");
  return config;
}

function readSecret(configDir, config, env) {
  if (config.tokenEnv) {
    const token = env[config.tokenEnv];
    if (typeof token !== "string" || !token.trim())
      throw new ConfigProblem(`环境变量 ${config.tokenEnv} 未设置或为空。`);
    if (/[\r\n]/.test(token)) throw new ConfigProblem(`环境变量 ${config.tokenEnv} 中的令牌格式无效。`);
    return { token: token.trim(), source: `env:${config.tokenEnv}` };
  }
  const file = join(configDir, "secrets.json");
  const info = lstatSync(file, { throwIfNoEntry: false });
  if (!info) throw new ConfigProblem("缺少 Home Assistant 访问令牌。运行 pa-ha configure --token-stdin 写入 secrets.json，或设置 tokenEnv。");
  if (!info.isFile()) throw new ConfigProblem("secrets.json 不是普通文件。", "failed");
  if ((info.mode & 0o077) !== 0)
    throw new ConfigProblem("secrets.json 权限过宽，请执行 chmod 600 secrets.json。");
  const { value } = readObject(file, "secrets.json");
  for (const key of Object.keys(value)) {
    if (!SECRET_KEYS.has(key))
      throw new ConfigProblem(`secrets.json 含未知字段：${key.slice(0, 40)}。`);
  }
  const token = value.accessToken;
  if (typeof token !== "string" || !token.trim())
    throw new ConfigProblem("secrets.json 缺少 accessToken。");
  if (/[\r\n]/.test(token)) throw new ConfigProblem("secrets.json 中的 accessToken 格式无效。");
  return { token: token.trim(), source: "secrets.json" };
}

export function loadHaConfig(configDir, env = process.env) {
  try {
    const configFile = join(configDir, "config.json");
    if (!existsSync(configFile))
      throw new ConfigProblem("尚未配置 Home Assistant。运行 pa-ha configure 写入地址、实体和凭据。");
    const { value: raw } = readObject(configFile, "config.json");
    const config = parseHaConfig(raw);
    if (!config.enabled)
      throw new ConfigProblem("Home Assistant 已在 config.json 中停用。");
    const { token, source } = readSecret(configDir, config, env);
    return { ok: true, config, token, credential: source, dir: configDir };
  } catch (error) {
    if (error instanceof ConfigProblem)
      return { ok: false, status: error.status, detail: error.message, dir: configDir };
    return { ok: false, status: "failed", detail: "Home Assistant 配置读取失败，请检查本地配置文件。", dir: configDir };
  }
}

export function configSummary(loaded) {
  if (!loaded.ok) return `Home Assistant 配置不可用：${loaded.detail}`;
  const { config, credential, dir } = loaded;
  return [
    "Home Assistant 配置：",
    `目录：${dir}`,
    `地址：${config.url}`,
    `观察实体（${config.entities.length}）：${config.entities.join("、")}`,
    config.control === "all" ? "控制范围：全部，命令跟随 Home Assistant 的服务增减"
      : `可控制灯（${config.control.length}）：${config.control.join("、") || "无（只读）"}`,
    `凭据来源：${credential}`,
    `确认超时：${config.confirmTimeoutMs}ms，请求超时：${config.requestTimeoutMs}ms`,
  ].join("\n");
}

export function writeHaConfig(configDir, rawConfig, token) {
  const config = parseHaConfig(rawConfig);
  if (token !== undefined && config.tokenEnv)
    throw new ConfigProblem("tokenEnv 与本地 secrets.json 只能二选一。");
  if (token !== undefined) {
    if (typeof token !== "string" || !token.trim() || /[\r\n]/.test(token))
      throw new ConfigProblem("访问令牌为空或格式无效。");
  }
  if (token === undefined && !config.tokenEnv)
    throw new ConfigProblem("请用 --token-stdin 提供访问令牌，或用 --token-env 指定环境变量。");
  privateDirectory(configDir);
  writePrivateJson(join(configDir, "config.json"), rawConfig);
  const secrets = join(configDir, "secrets.json");
  if (token !== undefined) {
    writePrivateJson(secrets, { accessToken: token.trim() });
  } else if (existsSync(secrets)) {
    // 改用环境变量后不在磁盘保留旧令牌。
    rmSync(secrets, { force: true });
  }
  return { config, configPath: join(configDir, "config.json"), secretsPath: secrets };
}

export const MANAGED_FILES = ["config.json", "secrets.json"];

export function cleanupHaConfig(configDir) {
  const dir = resolve(configDir);
  if (basename(dir) !== "pa-ha")
    throw new ConfigProblem("拒绝清理不是 pa-ha 的目录。", "failed");
  const info = lstatSync(dir, { throwIfNoEntry: false });
  if (!info) return { existed: false, removed: [], preserved: [], directoryRemoved: false };
  if (info.isSymbolicLink())
    throw new ConfigProblem("pa-ha 是符号链接，拒绝清理；未修改任何文件。", "failed");
  if (!info.isDirectory())
    throw new ConfigProblem("pa-ha 不是目录，拒绝清理；未修改任何文件。", "failed");
  const removed = [];
  const preserved = [];
  for (const name of readdirSync(dir).sort()) {
    const path = join(dir, name);
    const entry = lstatSync(path);
    if (MANAGED_FILES.includes(name) && entry.isFile()) {
      try {
        unlinkSync(path);
      } catch {
        throw new ConfigProblem(`无法删除 ${name}，请检查权限；未删除其他内容。`, "failed");
      }
      removed.push(name);
    } else {
      preserved.push(name);
    }
  }
  let directoryRemoved = false;
  if (!preserved.length) {
    try {
      rmdirSync(dir);
      directoryRemoved = true;
    } catch {
      throw new ConfigProblem("无法移除空的 pa-ha 目录，请检查权限。", "failed");
    }
  }
  return { existed: true, removed, preserved, directoryRemoved };
}
