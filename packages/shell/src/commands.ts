import { createHash } from "node:crypto";
import { Service, type Context } from "@deepseek-ai/cordis";
import type { Agent } from "@deepseek-ai/dsh-agent";
import type { ToolBatchInput, ToolDefinition } from "@deepseek-ai/dsh-tools";
import { executeToolBatch, ToolExecutionPipeline } from "@deepseek-ai/dsh-tools/pipeline";
import type { CommandContracts } from "./contracts.ts";

export interface ShellCommand {
  /** One local command word. The host supplies the plugin path. */
  command: string;
  /** Short label for group help. Detailed text belongs in tool.description. */
  summary: string;
  /** A private DSH definition. Do not also register it with ctx.tools. */
  tool: ToolDefinition;
  /** Optional extra live restriction. It cannot grant access. */
  when?: (agent: Agent) => boolean;
  /** Change for a semantic change not represented by the schemas or help. */
  version?: string;
}

export interface ShellNamespace {
  readonly path: string;
  register(command: ShellCommand): () => void;
  dispose(): void;
}

export type HostGroup = { name: string; summary: string; commands: ShellCommand[] };
export type PrivateTarget = { tool: ToolDefinition; active(): boolean };

export interface PaCli {
  readonly restricted: boolean;
  enabled(agent: Agent): boolean;
  /** Bind one plugin instance to its full space-separated path after pa. */
  namespace(path: string, summary: string): ShellNamespace;
  track?(agent: Agent, refs: Set<string>): void;
}

declare module "@deepseek-ai/cordis" {
  interface Context { paCli: PaCli }
}

type Binding = Readonly<ShellCommand> & { readonly signature: string };
type Branch = { command: string; summary: string; owner: Context["fiber"]; children: Tree };
type Tree = Map<string, Branch | Binding>;
const word = /^[a-z][a-z0-9-]{0,63}$/;
// Path words have no underscore, so this prefix cannot reach another plugin.
const subtree = /^pa_ext_[a-z][a-z0-9-]*(?:_[a-z][a-z0-9-]*)*_\*$/;
const digest = (fields: unknown[]) => createHash("sha256").update(JSON.stringify(fields)).digest("hex");

function ancestors(fiber: Context["fiber"]) {
  const parents: Context["fiber"][] = [];
  while (fiber !== fiber.parent.fiber) {
    fiber = fiber.parent.fiber;
    parents.push(fiber);
  }
  return parents;
}

function checkSummary(summary: string) {
  if (typeof summary !== "string" || !/^[\p{L}\p{N}][\p{L}\p{N} 、，（）·-]{0,35}$/u.test(summary))
    throw Error("PA 命令简介须为简短的单行能力名称");
}

// Cordis binds this.ctx to the consumer. A path is owned by its actual
// plugin instance, never by a display name, package name or a shared prefix.
export class ShellCommands extends Service implements PaCli {
  readonly restricted: boolean;
  readonly enabled: (agent: Agent) => boolean;
  private readonly roots: Tree = new Map();
  private readonly owners = new Map<Context["fiber"], Branch>();
  private readonly reserved: Set<string>;
  private readonly grants: Set<string>;
  /** Prefixes from entries such as pa_ext_ha_*, covering commands added later. */
  private readonly subtrees: string[];

  constructor(ctx: Context, options: {
    enabled: (agent: Agent) => boolean; restricted: boolean; grants?: readonly string[];
    reserved: string[]; guides: ShellCommand[]; management?: HostGroup[];
  }) {
    super(ctx, "paCli");
    this.restricted = options.restricted;
    this.enabled = options.enabled;
    this.grants = new Set([...(options.grants ?? []), ...options.guides.map(guide => guide.tool.name)]);
    this.subtrees = (options.grants ?? []).filter(grant => subtree.test(grant)).map(grant => grant.slice(0, -1));
    this.reserved = new Set([...options.reserved.map(path => path.split(" ")[0]), ...options.guides.map(guide => guide.command),
      "skill", "mcp", "plugin"]);
    for (const guide of options.guides) this.bind(this.roots, "", guide);
    // Only trusted host policy can create these roots, independently of
    // ordinary plugin grants. Each action is checked again for its target.
    for (const { name, summary, commands } of options.management ?? []) {
      const children: Tree = new Map();
      this.roots.set(name, { command: name, summary, children, owner: ctx.fiber });
      for (const spec of commands) {
        this.grants.add(spec.tool.name);
        this.bind(children, name, spec);
      }
    }
  }

  namespace(path: string, summary: string): ShellNamespace {
    const parts = typeof path === "string" ? path.split(" ") : [];
    if (!parts.length || !parts.every(part => word.test(part)) || this.reserved.has(parts[0]))
      throw Error("PA 插件路径无效或与内置入口冲突");
    checkSummary(summary);
    const owner = this.ctx.fiber;
    if (this.owners.has(owner)) throw Error("当前插件已经绑定 PA 命令路径");
    // Transparent Cordis wrappers may sit between two named plugins. Require
    // exactly one new segment below the nearest ancestor that owns a branch.
    const parent = ancestors(owner).map(f => this.owners.get(f)).find(Boolean);
    const key = parts[parts.length - 1];
    if (parts.slice(0, -1).join(" ") !== (parent?.command ?? "")) throw Error("PA 插件路径与父插件不一致");
    const siblings = parent?.children ?? this.roots;
    if (siblings.has(key)) throw Error("PA 插件路径已占用或与命令冲突");
    // A wrapper cannot become a new parent of an already published path.
    for (const sibling of siblings.values()) {
      if ("children" in sibling && ancestors(sibling.owner).includes(owner))
        throw Error("请在子插件注册前绑定父插件路径");
    }
    const node: Branch = { command: path, summary, owner, children: new Map() };
    const dispose = this.ctx.effect(() => {
      siblings.set(key, node);
      this.owners.set(owner, node);
      return () => {
        if (siblings.get(key) !== node) return;
        siblings.delete(key);
        this.release(node);
      };
    });
    return Object.freeze({ path, dispose, register: (spec: ShellCommand) => {
      if (this.owners.get(owner) !== node) throw Error("PA 插件命名空间已释放");
      return this.bind(node.children, path, spec);
    } });
  }

  private release(node: Branch) {
    this.owners.delete(node.owner);
    for (const child of node.children.values()) if ("children" in child) this.release(child);
    node.children.clear();
  }

  private bind(tree: Tree, path: string, spec: ShellCommand) {
    const { command: name, summary, tool, version, when } = spec;
    if (typeof name !== "string" || !word.test(name)) throw Error("PA 子命令须为单个相对名称");
    if (tree.has(name)) throw Error("PA 子命令重复或与子树冲突");
    checkSummary(summary);
    const command = path ? path + " " + name : name;
    if (tool.name !== "pa_ext_" + command.replaceAll(" ", "_") || this.ctx.tools.get(tool.name))
      throw Error("PA 私有工具名应为 pa_ext_ 加完整命令路径，空格换为下划线，且仅由 Shell 注册");
    const signature = digest([summary, tool.description, tool.parameters, tool.output.schema, version]);
    const binding = Object.freeze({ command, summary, tool: Object.freeze({ ...tool }), version, when, signature });
    return this.ctx.effect(() => {
      tree.set(name, binding);
      return () => { if (tree.get(name) === binding) tree.delete(name); };
    });
  }

  private lookup(words: readonly string[]) {
    let tree = this.roots;
    let node: Branch | Binding | undefined;
    for (const key of words) {
      node = tree.get(key);
      if (!node || !("children" in node)) break;
      tree = node.children;
    }
    return node;
  }

  private granted(name: string) {
    return this.grants.has(name) || this.subtrees.some(prefix => name.startsWith(prefix));
  }

  private allows(b: Binding, agent: Agent) {
    if (!this.enabled(agent) || agent.session.id !== "pa-main" || this.ctx.get("paFork")?.info(agent)
      || !this.granted(b.tool.name) || this.ctx.tools.get(b.tool.name, agent)) return false;
    try { return (!b.when || b.when(agent) === true) && this.lookup(b.command.split(" ")) === b; }
    catch { return false; }
  }

  match(agent: Agent, argv: readonly string[]) {
    const node = this.lookup(argv);
    if (node && "tool" in node && this.allows(node, agent)) return node;
  }

  // Hash only authorized descendants, independent of mount order. Neither
  // hidden siblings nor a plugin's leaf list enter the Main notice state.
  private revision(node: Branch | Binding, agent: Agent): string | undefined {
    if ("tool" in node) return this.allows(node, agent) ? node.signature : undefined;
    const revisions: string[] = [];
    for (const [key, child] of node.children) {
      const revision = this.revision(child, agent);
      if (revision) revisions.push(key + ":" + revision);
    }
    if (revisions.length) return digest([node.summary, revisions.sort()]);
  }

  help(agent: Agent, words: readonly string[]): { command: string; summary: string; tool?: ToolDefinition }[] {
    const node = this.lookup(words);
    if (words.length && (!node || node.command !== words.join(" "))) return [];
    if (node && "tool" in node) return this.allows(node, agent)
      ? [{ command: node.command, summary: node.summary, tool: node.tool }] : [];
    return [...(node?.children ?? this.roots).values()]
      .filter(child => this.revision(child, agent)).map(({ command, summary }) => ({ command, summary }));
  }

  snapshot(agent: Agent): CommandContracts {
    const commands: CommandContracts = Object.create(null);
    for (const [name, node] of this.roots) {
      const signature = this.revision(node, agent);
      if (signature) commands[name] = { summary: node.summary, signature };
    }
    return commands;
  }

  execute(b: Binding, batch: ToolBatchInput, target?: PrivateTarget) {
    // Private executor-owned lookup. Keep the original step, actor, signal,
    // guards, approval waterfall and post-execute policies. DSH looks up the
    // exact binding again after approval, so an unload cannot swap in new code.
    const tool = target?.tool ?? b.tool;
    const pipeline = new ToolExecutionPipeline(this.ctx, {
      get: (name, agent, set) => {
        if (!batch.agent || agent !== batch.agent || name !== tool.name || !set || set !== batch.toolSet
          || !set.view(batch.agent).has("shell") || !this.allows(b, batch.agent)
          || (target && !target.active())) return;
        return tool;
      },
    });
    return executeToolBatch(batch, pipeline, () => 1);
  }
}
