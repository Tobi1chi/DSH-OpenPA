// Reads what the architecture graph needs straight from the code: assembled plugins and their packages,
// Cordis services provided and used, tools registered, event kinds published, and the agents in the profile.
// node scripts/arch/extract.mjs  prints the facts as JSON.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import ts from "typescript";
import { parseDocument } from "yaml";

export const root = resolve(import.meta.dirname, "../..");

const read = (path) => readFileSync(path, "utf8");
const json = (path) => JSON.parse(read(path));

/** Profile YAML with `!!js` tags kept as their source text. */
export function readYaml(path) {
  const js = { tag: "tag:yaml.org,2002:js", resolve: (text) => ({ js: text }) };
  return parseDocument(read(path), { customTags: [js] }).toJS();
}

/** Workspace packages by name. Workspace entries end in `/*` or name one folder. */
function workspacePackages() {
  const out = new Map();
  for (const entry of json(join(root, "package.json")).workspaces) {
    const dirs = entry.endsWith("/*")
      ? readdirSync(join(root, entry.slice(0, -2))).map((d) => join(entry.slice(0, -2), d))
      : [entry];
    for (const dir of dirs) {
      const file = join(root, dir, "package.json");
      if (!existsSync(file)) continue;
      const pkg = json(file);
      out.set(pkg.name, { name: pkg.name, dir, description: pkg.description ?? "", deps: Object.keys({ ...pkg.dependencies, ...pkg.peerDependencies }) });
    }
  }
  return out;
}

/** The plugins `bin/pa` registers with DSH, in load order. */
function bundles() {
  const m = /const bundles = (\[[^\]]*\]);/.exec(read(join(root, "bin/pa.mjs")));
  if (!m) throw new Error("bin/pa.mjs 里找不到 bundles 清单。");
  return JSON.parse(m[1]);
}

/** Group workspace packages by module, keeping the shell separate. */
function moduleOf(dir) {
  const parts = dir.split("/");
  return parts[0] === "modules" ? { id: parts[1], dir: join("modules", parts[1]) } : { id: "pa-" + parts[1], dir };
}

function sourceFiles(dir) {
  const out = [];
  const walk = (d) => {
    for (const name of readdirSync(d)) {
      const path = join(d, name);
      if (["node_modules", "dist", "test", "tests", ".tmp", "data", "client", "public", "assets"].includes(name)) continue;
      if (statSync(path).isDirectory()) walk(path);
      else if (/\.(ts|mts|js|mjs)$/.test(name) && !/\.(test|d)\.[mc]?[jt]s$/.test(name)) out.push(path);
    }
  };
  if (existsSync(dir)) walk(dir);
  return out.sort();
}

const TOOL_PATTERNS = [
  /defineTool\(\s*\{\s*name:\s*"([a-z][a-z0-9_]*)"/g,
  /\b(?:register|tool)\(\s*"([a-z][a-z0-9_]*)"\s*,/g,
];
/** Tool names a source file registers. */
export function toolsIn(text) {
  const names = new Set();
  for (const pattern of TOOL_PATTERNS) for (const m of text.matchAll(pattern)) names.add(m[1]);
  // Tools defined as `name: "x"` inside a defineTool object spread over several lines.
  if (/defineTool\(|\bparameters\s*:/.test(text)) for (const m of text.matchAll(/^\s*name:\s*"([a-z][a-z0-9_]*)"\s*,/gm)) names.add(m[1]);
  return names;
}

/** Keep directly published events and envelopes built for later delivery. */
export function kindsIn(text, moduleId) {
  const kinds = new Set();
  if (!/\bkind\s*:\s*["'`][a-z]+\./.test(text)) return kinds;
  function visit(node) {
    if (ts.isPropertyAssignment(node) && node.name.text === "kind") {
      const object = node.parent, call = object.parent;
      const emits = ts.isCallExpression(call) && ts.isPropertyAccessExpression(call.expression)
        && ["publish", "event"].includes(call.expression.name.text);
      const source = object.properties.find((p) => ts.isPropertyAssignment(p) && p.name.text === "source");
      // Skip copies attributed to another plugin. A spread or computed source is inconclusive.
      if (moduleId && !emits && source && ts.isStringLiteralLike(source.initializer)) {
        const owner = source.initializer.text.split(":")[0];
        if (owner.startsWith("pa-") && owner !== moduleId) return;
      }
      const value = node.initializer;
      if (ts.isStringLiteralLike(value) && /^[a-z]+\.[a-z0-9_.]+$/.test(value.text)) kinds.add(value.text);
      if (ts.isTemplateExpression(value) && /^[a-z]+\.$/.test(value.head.text)) kinds.add(`${value.head.text}*`);
    }
    ts.forEachChild(node, visit);
  }
  visit(ts.createSourceFile("events.ts", text, ts.ScriptTarget.Latest, true));
  return kinds;
}

export function extract() {
  const packages = workspacePackages();
  const modules = new Map();
  for (const name of bundles()) {
    const pkg = packages.get(name);
    if (!pkg) throw new Error(`bin/pa.mjs 里的 ${name} 不在 workspaces 里。`);
    const mod = moduleOf(pkg.dir);
    if (!modules.has(mod.id)) modules.set(mod.id, { ...mod, bundles: [], packages: [] });
    modules.get(mod.id).bundles.push(name);
  }
  for (const pkg of packages.values()) {
    const mod = modules.get(moduleOf(pkg.dir).id);
    if (mod && pkg.dir.startsWith(mod.dir)) mod.packages.push(pkg);
  }

  const texts = new Map();
  for (const mod of modules.values()) {
    mod.packages.sort((a, b) => a.dir.localeCompare(b.dir));
    const names = new Set(mod.packages.map((p) => p.name));
    for (const p of mod.packages) {
      p.internal = p.deps.filter((d) => names.has(d)).sort();
      p.tests = existsSync(join(root, p.dir, "test")) && readdirSync(join(root, p.dir, "test")).some((f) => /\.test\.[mc]?[jt]s$/.test(f));
      delete p.deps;
    }
    texts.set(mod.id, mod.packages.flatMap((p) => sourceFiles(join(root, p.dir, "src"))).map((f) => [relative(root, f), read(f)]));
  }

  const provides = new Map();
  // Both ctx.provide(name, value) and a Cordis Service constructor publish a service.
  for (const [id, files] of texts) for (const [, text] of files)
    for (const m of text.matchAll(/(?:provide\(\s*|super\(\s*ctx\s*,\s*)"(pa[A-Za-z]+)"/g)) provides.set(m[1], id);

  for (const mod of modules.values()) {
    const files = texts.get(mod.id);
    const all = files.map(([, t]) => t).join("\n");
    mod.provides = [...provides].filter(([, id]) => id === mod.id).map(([s]) => s).sort();
    mod.uses = [...provides.keys()].filter((s) => provides.get(s) !== mod.id && new RegExp(`\\b${s}\\b`).test(all)).sort();
    // pa_ext_* are executor-private definitions, never registered as Agent tools.
    mod.tools = [...new Set(files.flatMap(([, t]) => [...toolsIn(t)]))]
      .filter(name => mod.id !== "pa-shell" || !name.startsWith("pa_ext_")).sort();
    mod.publishes = [...new Set(files.flatMap(([, t]) => [...kindsIn(t, mod.id)]))].sort();
  }

  const profile = readYaml(join(root, "profile/cordis.patch.yml"));
  const entries = [...profile, ...profile.flatMap((p) => p.insert ?? [])];
  const entry = (id) => entries.find((p) => p.id === id);
  const bus = entry("pa-agentmsg")?.config ?? {};
  const shell = entry("pa-shell")?.config ?? {};
  const agents = (bus.agents ?? []).map((a) => ({
    key: a.id, name: a.name, session: a.session, main: !!a.main,
    subscribes: a.subscribes ?? [], tools: a.tools ?? [],
  }));

  return {
    modules: [...modules.values()].map(({ id, dir, bundles, packages, provides, uses, tools, publishes }) =>
      ({ id, dir, bundles, packages, provides, uses, tools, publishes })),
    agents,
    dream: { fork: modules.has("pa-fork"), extraTools: shell.dreamExtraTools ?? [] },
    delegateTools: bus.delegateTools ?? [],
    spawnTools: entries.filter((p) => p.config?.provider === "spawn" && p.config.toolName).map((p) => p.config.toolName),
    /** Tools registered by specific files, for agents whose tools are mounted rather than listed. */
    toolsInFiles(moduleId, files) {
      const mod = modules.get(moduleId);
      if (!mod) throw new Error(`没有插件 ${moduleId}。`);
      return [...new Set(files.flatMap((entry) => {
        // One exported function can register different tools depending on its arguments.
        const { file: ref, pick } = typeof entry === "string" ? { file: entry } : entry;
        const [file, fn] = ref.split("#");
        const path = join(root, mod.dir, file);
        if (!existsSync(path)) throw new Error(`${mod.id} 里没有 ${file}。`);
        let text = read(path);
        if (fn) {
          const start = text.search(new RegExp(`^export (?:async )?function ${fn}\\(`, "m"));
          if (start < 0) throw new Error(`${mod.id} 的 ${file} 里没有函数 ${fn}。`);
          const end = text.slice(start).search(/^\}/m);
          text = text.slice(start, end < 0 ? undefined : start + end);
        }
        const found = toolsIn(text);
        if (!pick) return [...found];
        for (const tool of pick) if (!found.has(tool)) throw new Error(`${mod.id} 的 ${ref} 里没有工具 ${tool}。`);
        return pick;
      }))].sort();
    },
  };
}

if (import.meta.main ?? process.argv[1] === import.meta.filename) {
  const facts = extract();
  console.log(JSON.stringify({ ...facts, toolsInFiles: undefined }, null, 1));
}
