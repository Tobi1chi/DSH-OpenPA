import { createHash, randomUUID } from "node:crypto";
import { cpSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, renameSync,
  rmSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";

export const verbs = {
  skill: ["list", "search", "install", "read", "update", "remove"],
  mcp: ["list", "add", "inspect", "call", "enable", "disable", "remove"],
  plugin: ["list", "install", "enable", "disable"],
};
export type Kind = keyof typeof verbs;
export type Target = "main" | "coding" | "host";
export type Rule = {
  kind: Kind; name: string; target: Target; source: string; actions: string[];
};
export type Installed = Pick<Rule, "kind" | "target" | "name" | "source"> & {
  revision: string; enabled: boolean;
};
const key = (r: Pick<Rule, "kind" | "target" | "name">) => [r.kind, r.target, r.name].join("/");
const validName = /^[a-z][a-z0-9-]{0,31}$/;
const validSource = /^\.\/(?:[a-zA-Z0-9_-][a-zA-Z0-9._-]*\/)*[a-zA-Z0-9_-][a-zA-Z0-9._-]*$/;
// Only fixed, operator-independent messages of this type may cross the CLI.
export class ManagementError extends Error {}

function inside(root: string, path: string) {
  const part = relative(root, path);
  return !isAbsolute(part) && part !== ".." && !part.startsWith(".." + sep);
}

function checkFile(path: string, directory = false) {
  const s = lstatSync(path);
  if (realpathSync(path) !== path || !(directory ? s.isDirectory() : s.isFile() && s.nlink === 1))
    throw new ManagementError("需要本地普通文件或目录，不能使用链接");
  return s;
}

function ensureDirectory(root: string, path: string) {
  checkFile(root, true);
  for (const part of relative(root, path).split(sep)) {
    root = join(root, part);
    if (!existsSync(root)) mkdirSync(root, { mode: 0o700 });
    checkFile(root, true);
  }
}

function readJson(path: string) {
  if (checkFile(path).size > 256 * 1024) throw Error("配置文件过大");
  return JSON.parse(readFileSync(path, "utf8"));
}

function rulesOf(path: string): Rule[] {
  if (!isAbsolute(path) || path.includes("${")) throw Error("需要绝对策略路径");
  const { entries } = readJson(path);
  const seen = new Set<string>();
  if (!Array.isArray(entries)) throw Error("缺少授权清单");
  for (const r of entries as Rule[]) {
    if (!r || typeof r.kind !== "string" || !Object.hasOwn(verbs, r.kind) || typeof r.name !== "string" || !validName.test(r.name)
      || r.kind === "skill" && ["openpa-extend", "pa-ui-extend", "phone-rules"].includes(r.name)
      || !(r.kind === "plugin" ? r.target === "host" : ["main", "coding"].includes(r.target))
      || typeof r.source !== "string" || !validSource.test(r.source)
      || !Array.isArray(r.actions) || r.actions.some(a => !verbs[r.kind].includes(a))
      || seen.has(key(r)) || seen.has(key({ ...r, name: r.source }))) throw Error("授权清单格式或标识冲突");
    seen.add(key(r));
    seen.add(key({ ...r, name: r.source }));
  }
  return entries;
}

// A staged tree contains only regular files of one explicitly approved source.
// Hash the bytes we copy, never follow a directory link or copy sibling entries.
function tree(root: string) {
  checkFile(root, true);
  const hash = createHash("sha256");
  const files = new Map<string, Buffer>();
  let size = 0;
  function walk(dir: string) {
    for (const name of readdirSync(dir).sort()) {
      if (name.startsWith(".") || name === "node_modules" || /^(secrets|credentials)\.json$/i.test(name))
        throw new ManagementError("请提供不含隐藏文件、依赖或凭据的独立来源");
      const path = join(dir, name);
      const stat = lstatSync(path);
      if (stat.isDirectory()) { walk(path); continue; }
      size += stat.size;
      if (!stat.isFile() || stat.nlink !== 1 || files.size >= 1024 || size > 16 * 1024 * 1024)
        throw new ManagementError("来源包含链接、特殊文件或超出本地包限制");
      const data = readFileSync(path);
      const part = relative(root, path).split(sep).join("/");
      hash.update(JSON.stringify([part, data.length])).update(data);
      files.set(part, data);
    }
  }
  walk(root);
  return { files, revision: hash.digest("hex") };
}

export class ManagementStore {
  readonly rules: Rule[];
  readonly root: string;
  readonly data: string;
  readonly index: string;
  private installed = new Map<string, Installed>();

  constructor(policy: string, data: string) {
    if (inside(data, policy)) throw Error("请将授权清单放在 PA 数据目录之外");
    this.root = dirname(policy);
    this.rules = rulesOf(policy);
    this.data = join(data, "pa-managed");
    this.index = join(this.data, "bindings.json");
    ensureDirectory(data, this.data);
    if (!existsSync(this.index)) return;
    const records: Installed[] = readJson(this.index);
    if (!Array.isArray(records)) throw Error("安装状态无效");
    for (const r of records) {
      if (!r || typeof r.revision !== "string" || !/^[a-f0-9]{64}$/.test(r.revision) || typeof r.enabled !== "boolean"
        || typeof r.name !== "string" || !validName.test(r.name) || typeof r.kind !== "string"
        || !Object.hasOwn(verbs, r.kind) || !(r.kind === "plugin" ? r.target === "host" : ["main", "coding"].includes(r.target))
        || typeof r.source !== "string" || !validSource.test(r.source) || this.installed.has(key(r))) throw Error("安装记录无效");
      this.installed.set(key(r), this.record(r, r.revision, r.enabled));
    }
  }

  // A persisted entry never grants access. Bindings must still match host policy.
  get(rule: Rule) {
    const item = this.installed.get(key(rule));
    return item?.source === rule.source ? item : undefined;
  }
  active(rule: Rule) {
    const r = this.get(rule);
    if (!r?.enabled || !rule.actions.includes(rule.kind === "mcp" ? "add" : "install")) return;
    return rule.kind === "skill" || rule.actions.includes("enable") ? r : undefined;
  }
  set(rule: Rule, record?: Installed) {
    const updated = new Map(this.installed);
    if (record) updated.set(key(rule), record);
    else updated.delete(key(rule));
    const temp = this.index + "." + randomUUID();
    try {
      const json = JSON.stringify([...updated.values()], null, 2) + "\n";
      if (Buffer.byteLength(json) > 256 * 1024) throw new ManagementError("安装记录已满，请先清理旧项");
      checkFile(this.data, true);
      writeFileSync(temp, json, { mode: 0o600, flag: "wx" });
      renameSync(temp, this.index);
      this.installed = updated;
    } finally { rmSync(temp, { force: true }); }
  }

  source(r: Pick<Rule, "source">) {
    const path = resolve(this.root, r.source);
    if (!inside(this.root, path) || inside(dirname(this.data), path) || inside(path, this.data))
      throw new ManagementError("请将来源放在宿主清单下的独立目录");
    return path;
  }

  server(rule: Rule, binding?: Installed) {
    const path = this.source(rule);
    const spec = readJson(path);
    const revision = createHash("sha256").update(JSON.stringify(spec)).digest("hex");
    if (binding && revision !== binding.revision) throw new ManagementError("MCP 来源变更，请移除后重新添加");
    if (spec.serverName !== undefined && spec.serverName !== rule.name) throw new ManagementError("MCP 名称与授权不一致");
    const base = { serverName: rule.name, startupTimeoutMs: 8000, toolCallTimeoutMs: 30000,
      failOnStartupError: true, expandTemplates: true };
    const allowed = (keys: string[]) => Object.keys(spec).every(k => ["transport", "serverName", ...keys].includes(k));
    if (spec.transport === "stdio" && allowed(["command", "args"]) && typeof spec.command === "string"
      && (spec.command === "node" || isAbsolute(spec.command))
      && Array.isArray(spec.args ?? []) && (spec.args ?? []).every((a: unknown) => typeof a === "string" && !a.includes("${"))) {
      const command = spec.command === "node" ? process.execPath : spec.command;
      if (command.includes("${")) throw Error("无效的 MCP 启动命令");
      return { revision, config: { ...base, transport: "stdio" as const, command, args: spec.args ?? [], cwd: dirname(path) } };
    }
    if (spec.transport === "streamable-http" && allowed(["url"]) && typeof spec.url === "string") {
      const url = new URL(spec.url);
      if (["http:", "https:"].includes(url.protocol) && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
        && !url.username && !url.password && !url.search && !url.hash && !spec.url.includes("${"))
        return { revision, config: { ...base, transport: "streamable-http" as const, url: url.href } };
    }
    throw new ManagementError("MCP 必须是宿主批准的本地 stdio 或回环 HTTP 配置");
  }

  snapshot(rule: Rule) {
    const { files, revision } = tree(this.source(rule));
    if (rule.kind === "skill") {
      if (!files.has("SKILL.md")) throw new ManagementError("技能缺少 SKILL.md");
    } else {
      const pkg = JSON.parse(files.get("package.json")?.toString("utf8") ?? "{}");
      const patch = pkg.dsh?.bundle?.patch;
      const patches = typeof patch === "string" ? [patch] : patch;
      if (pkg.name !== rule.name || !Array.isArray(patches) || !patches.length ||
        patches.some((p: unknown) => typeof p !== "string" || !files.has(p.replace(/^\.\//, ""))))
        throw new ManagementError("需要与授权同名且包含本地 patch 的 DSH bundle");
    }
    const record = this.record(rule, revision, rule.kind === "skill");
    const dest = this.directory(record);
    if (!existsSync(dest)) {
      const stage = join(this.data, randomUUID());
      try {
        mkdirSync(stage, { mode: 0o700 });
        for (const [name, content] of files) {
          const path = join(stage, name);
          mkdirSync(dirname(path), { mode: 0o700, recursive: true });
          writeFileSync(path, content, { flag: "wx", mode: 0o600 });
        }
        ensureDirectory(this.data, dirname(dest));
        renameSync(stage, dest);
      } finally { rmSync(stage, { recursive: true, force: true }); }
    }
    this.verify(record);
    return record;
  }

  record({ kind, target, name, source }: Omit<Rule, "actions">, revision: string, enabled: boolean): Installed {
    return { kind, target, name, source, revision, enabled };
  }
  directory(item: Installed) {
    return join(this.data, item.kind, item.target, item.revision, item.name);
  }
  verify(item: Installed) {
    const path = this.directory(item);
    if (tree(path).revision !== item.revision) throw new ManagementError("安装快照已改变");
    if (item.kind === "plugin" && tree(this.source(item)).revision !== item.revision)
      throw new ManagementError("插件来源已变更，请停用后重新安装");
    return path;
  }
  discardSkill(r: Installed) {
    if (r.kind !== "skill") return;
    const path = this.directory(r);
    if (existsSync(path) && tree(path).revision === r.revision) rmSync(path, { recursive: true });
  }
}

// Use the same profile bundle mechanism as the launcher, without editing the
// user's patch. Resolve only the installed, approved content-addressed copy.
export function managedBundles(policy: string, data: string, profile: string, off: ReadonlySet<string>) {
  const store = new ManagementStore(policy, data);
  const bundles: string[] = [];
  for (const rule of store.rules) {
    if (rule.kind !== "plugin" || off.has(rule.name)) continue;
    const item = store.active(rule);
    if (!item) continue;
    try {
      const path = store.verify(item);
      const folder = "./pa-managed/" + item.revision + "/" + item.name;
      const dest = join(profile, folder);
      ensureDirectory(profile, dirname(dest));
      if (!existsSync(dest)) cpSync(path, dest, { recursive: true, errorOnExist: true, force: false });
      if (tree(dest).revision !== item.revision) throw Error("插件副本已改变");
      bundles.push(folder);
    } catch {
      console.warn("跳过未通过来源或副本校验的本地插件 " + rule.name);
    }
  }
  return bundles;
}
