#!/usr/bin/env node
import { readFileSync } from "node:fs";
import {
  ConfigProblem, cleanupHaConfig, configSummary, dataDirectory, loadHaConfig, writeHaConfig,
} from "../src/config.mjs";

const usage = `用法：
  pa-ha configure --url <地址> --entities <实体,...> [--control <灯,...>|all] (--token-stdin | --token-env <变量名>)
                  [--data-dir <PA_DATA_DIR>] [--request-timeout-ms N] [--confirm-timeout-ms N]
                  [--confirm-poll-ms N] [--reconnect-min-ms N] [--reconnect-max-ms N]
  pa-ha show [--data-dir <PA_DATA_DIR>]
  pa-ha cleanup --yes [--data-dir <PA_DATA_DIR>]

说明：
  configure 写入 <PA_DATA_DIR>/pa-ha/config.json 和 secrets.json（目录 0700，文件 0600）。
  令牌只从标准输入或环境变量名读取，不接受 --token 参数；show 不会输出令牌。`;

function parseOptions(argv) {
  const options = {};
  const flags = new Set();
  const valued = new Set([
    "url", "entities", "control", "token-env", "data-dir", "request-timeout-ms",
    "confirm-timeout-ms", "confirm-poll-ms", "reconnect-min-ms", "reconnect-max-ms",
  ]);
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith("--")) throw new ConfigProblem(`无法识别的参数：${arg.slice(0, 40)}`);
    const key = arg.slice(2);
    if (["token-stdin", "yes", "help"].includes(key)) { flags.add(key); continue; }
    if (!valued.has(key)) {
      if (key === "token") throw new ConfigProblem("不接受 --token 参数；请用 --token-stdin 或 --token-env。");
      throw new ConfigProblem(`未知选项：--${key.slice(0, 40)}`);
    }
    const value = argv[++i];
    if (value === undefined || value.startsWith("--")) throw new ConfigProblem(`--${key} 缺少值。`);
    options[key] = value;
  }
  return { options, flags };
}

function numberOption(options, key) {
  if (options[key] === undefined) return undefined;
  const value = Number(options[key]);
  if (!Number.isInteger(value)) throw new ConfigProblem(`--${key} 须为整数。`);
  return value;
}

function listOption(value) {
  return value === undefined ? [] : value.split(",").map(item => item.trim()).filter(Boolean);
}

function configure(options, flags, base) {
  if (flags.has("token-stdin") && options["token-env"])
    throw new ConfigProblem("--token-stdin 与 --token-env 只能二选一。");
  if (!options.url) throw new ConfigProblem("缺少 --url。");
  if (!options.entities) throw new ConfigProblem("缺少 --entities。");
  let token;
  if (flags.has("token-stdin")) {
    token = readFileSync(0, "utf8").trim();
    if (!token) throw new ConfigProblem("标准输入没有访问令牌。");
  }
  const raw = {
    url: options.url,
    entities: listOption(options.entities),
    control: options.control === "all" ? "all" : listOption(options.control),
  };
  if (options["token-env"]) raw.tokenEnv = options["token-env"];
  const requestTimeoutMs = numberOption(options, "request-timeout-ms");
  const confirmTimeoutMs = numberOption(options, "confirm-timeout-ms");
  const confirmPollMs = numberOption(options, "confirm-poll-ms");
  if (requestTimeoutMs !== undefined) raw.requestTimeoutMs = requestTimeoutMs;
  if (confirmTimeoutMs !== undefined) raw.confirmTimeoutMs = confirmTimeoutMs;
  if (confirmPollMs !== undefined) raw.confirmPollMs = confirmPollMs;
  const minDelayMs = numberOption(options, "reconnect-min-ms");
  const maxDelayMs = numberOption(options, "reconnect-max-ms");
  if (minDelayMs !== undefined || maxDelayMs !== undefined) {
    raw.reconnect = {};
    if (minDelayMs !== undefined) raw.reconnect.minDelayMs = minDelayMs;
    if (maxDelayMs !== undefined) raw.reconnect.maxDelayMs = maxDelayMs;
  }
  const dir = dataDirectory(base);
  const written = writeHaConfig(dir, raw, token);
  const summary = {
    ok: true,
    config: written.config,
    credential: raw.tokenEnv ? `env:${raw.tokenEnv}` : "secrets.json",
    dir,
  };
  console.log(`已写入 ${written.configPath}`);
  console.log(configSummary(summary));
}

function show(base) {
  const dir = dataDirectory(base);
  const loaded = loadHaConfig(dir);
  if (!loaded.ok) throw new ConfigProblem(loaded.detail, loaded.status);
  console.log(configSummary(loaded));
}

function formatNames(names) {
  const shown = names.slice(0, 10).map(name => JSON.stringify(name)).join("、");
  return names.length > 10 ? `${shown} 等 ${names.length} 项` : shown;
}

function cleanup(flags, base) {
  const dir = dataDirectory(base);
  if (!flags.has("yes")) {
    console.log(`将只清理 ${dir} 中由本插件管理的 config.json 和 secrets.json；其他文件、子目录和符号链接都会保留。确认后加 --yes 重新运行。`);
    process.exitCode = 1;
    return;
  }
  const result = cleanupHaConfig(dir);
  if (!result.existed) {
    console.log(`${dir} 不存在，无需清理`);
    return;
  }
  if (result.removed.length) {
    console.log(`已清理 ${dir} 中由本插件管理的文件：${result.removed.join("、")}`);
  } else {
    console.log(`${dir} 中没有本插件的 config.json 或 secrets.json 可清理。`);
  }
  if (result.preserved.length) {
    console.log(`已保留目录 ${dir} 及其中未管理的 ${result.preserved.length} 项内容：${formatNames(result.preserved)}`);
  } else if (result.directoryRemoved) {
    console.log(`已删除空的 ${dir} 目录`);
  }
}

function main() {
  const [command, ...rest] = process.argv.slice(2);
  if (!command || command === "--help" || command === "help") { console.log(usage); return; }
  const { options, flags } = parseOptions(rest);
  if (flags.has("help")) { console.log(usage); return; }
  const base = options["data-dir"];
  if (command === "configure") return configure(options, flags, base);
  if (command === "show" || command === "status") return show(base);
  if (command === "cleanup" || command === "uninstall") return cleanup(flags, base);
  throw new ConfigProblem(`未知命令：${command.slice(0, 40)}。查看 pa-ha --help。`);
}

try {
  main();
} catch (error) {
  const message = error instanceof ConfigProblem ? error.message : "pa-ha 命令执行失败，请检查参数。";
  console.error(message);
  process.exitCode = error instanceof ConfigProblem ? 1 : 2;
}
