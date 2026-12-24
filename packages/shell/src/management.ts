import type { Context } from "@deepseek-ai/cordis";
import { defineTool } from "@deepseek-ai/dsh-tools";
import type { HostGroup, PrivateTarget } from "./commands.ts";
import { managedRoles, readSkill } from "./managed-roles.ts";
import { type Kind, type Rule, type Target, ManagementError, ManagementStore, verbs } from "./managed-store.ts";

const labels = { skill: "管理本地技能", mcp: "管理获准的 MCP 服务", plugin: "管理本地插件" };
const hints: Record<string, string> = {
  list: "列出已安装项", search: "查找获准的本地来源", install: "从批准目录安装",
  read: "读取 Main 的技能", update: "按名称更新技能快照", remove: "移除绑定并撤回访问",
  add: "添加本地配置，随后用 enable 启用", inspect: "检查绑定，Main 可查看工具参数",
  call: "调用 Main 已启用的 MCP 工具", enable: "启用已安装项", disable: "停用已安装项",
};
const restricted = (op: string) => op === "call" || op === "read";
const bySource = (op: string) => op === "install" || op === "add";
type Input = { target: Target; value?: string };
type Prepared = { args: object; target?: PrivateTarget };

function syntax(kind: Kind, op: string, rules: Rule[]) {
  const value = bySource(op) ? " ./来源路径" : op === "list" ? "" : op === "search" ? " [关键词]"
    : op === "call" ? " 服务名 工具名 '{\"参数\":\"值\"}'" : " 名称";
  const target = kind === "plugin" ? "" : " --target " + [...new Set(rules.map(r => r.target))].join("|");
  return "pa " + kind + " " + op + value + target;
}

function parse(kind: Kind, op: string, argv: string[], stdin?: string) {
  const words = [...argv];
  const index = words.indexOf("--target");
  const target = index < 0 ? (kind === "plugin" ? "host" : undefined) : words.splice(index, 2)[1];
  if (kind === "plugin" ? target !== "host" : target !== "main" && target !== "coding")
    throw SyntaxError("请明确指定目标");
  if (stdin?.trim()) {
    if (op !== "call") throw SyntaxError();
    words.push(stdin.trim());
  }
  if (words.some(w => w.startsWith("--")) || (op === "list" ? words.length !== 0 : op === "search"
    ? words.length > 1 : op === "call" ? words.length < 2 || words.length > 3 : words.length !== 1)) throw SyntaxError();
  const [value, tool, params] = words;
  return { input: { target: target as Target, value }, tool, params };
}

export function installManagement(ctx: Context, policy?: string, data?: string) {
  if (!policy || !data) return;
  const store = new ManagementStore(policy, data);
  const roles = managedRoles(ctx, store);
  const allowed = (kind: Kind, op: string, target?: Target) => store.rules.filter(r =>
    r.kind === kind && (!target || r.target === target) && (!restricted(op) || r.target === "main") && r.actions.includes(op)
    && (op !== "enable" && op !== "update" || r.actions.includes(kind === "mcp" ? "add" : "install")));
  const resolve = (kind: Kind, op: string, input: Input) => allowed(kind, op, input.target)
    .find(r => bySource(op) ? r.source === input.value : r.name === input.value);
  const status = (rule: Rule) => {
    const item = store.get(rule);
    return { name: rule.name, target: rule.target, installed: !!item, enabled: !!store.active(rule),
      revision: item?.revision.slice(0, 12), connection: rule.kind === "mcp" ? roles.status(rule) : undefined };
  };

  async function execute(kind: Kind, op: string, input: Input, signal: AbortSignal) {
    signal.throwIfAborted();
    const rules = allowed(kind, op, input.target);
    if (op === "list") return rules.filter(r => store.get(r)).map(status);
    if (op === "search") return rules.filter(r => r.name.includes(input.value ?? "") || r.source.includes(input.value ?? ""))
      .map(r => ({ ...status(r), source: r.source }));
    const rule = resolve(kind, op, input);
    if (!rule || op === "call") throw Error("未授权");
    const prior = store.get(rule);
    if (op === "add") {
      if (prior) return { ...status(rule), note: "已有同名记录，更换配置请先移除" };
      const { revision } = store.server(rule);
      store.set(rule, store.record(rule, revision, false));
      return { ...status(rule), note: "仅已登记。用 pa mcp enable " + rule.name + " --target " + rule.target + " 启用" };
    }
    if (op === "install" || op === "update") {
      if (op === "update" && !prior) throw new ManagementError("尚未安装，请先用 install");
      if (prior && op === "install" && (kind !== "plugin" || prior.enabled)) return { ...status(rule), note: "已安装" };
      const item = store.snapshot(rule);
      if (kind === "skill") {
        try { await readSkill(ctx, store, item, signal); }
        catch {
          if (prior?.revision !== item.revision) store.discardSkill(item);
          throw new ManagementError("请检查 SKILL.md 的名称、描述和模型调用权限");
        }
      }
      if (prior?.revision !== item.revision) {
        signal.throwIfAborted();
        store.set(rule, item);
        if (prior) {
          await roles.detach(rule);
          store.discardSkill(prior);
        }
      }
      return { ...status(rule), note: kind === "plugin" ? "仅已安装，启用后重启生效"
        : rule.target === "coding" ? "新建 Coding 任务时加载" : "用 pa skill read 按需读取" };
    }
    if (!prior) throw new ManagementError(kind === "mcp" ? "尚未登记，请先用 pa mcp add" : "尚未安装，请先用 install");
    if (op === "read") {
      if (!store.active(rule)) throw new ManagementError("当前宿主未授权使用此技能");
      const skill = await readSkill(ctx, store, prior, signal);
      return { name: skill.name, content: skill.content, resourceBase: skill.resourceBase };
    }
    if (op === "inspect") {
      return { ...status(rule), ...(rule.target === "main" ? { tools: roles.inspect(rule) } : {}) };
    }
    if (op === "enable") {
      if (!prior.enabled || (kind === "mcp" && roles.status(rule) === "failed")) {
        const item = { ...prior, enabled: true };
        if (kind === "mcp") {
          await roles.detach(rule);
          await roles.enable(rule, item, signal);
        } else store.verify(item);
        try { signal.throwIfAborted(); store.set(rule, item); }
        catch (error) { await roles.detach(rule); throw error; }
      }
    } else if (op === "disable" || op === "remove") {
      store.set(rule, op === "remove" ? undefined : { ...prior, enabled: false });
      await roles.detach(rule);
      if (kind === "skill") store.discardSkill(prior);
    } else throw Error("未知操作");
    return { ...status(rule), note: kind === "plugin" ? "已更新下次启动的装配，重启生效"
      : op === "enable" && rule.target === "coding" ? "已通过连接探测，新建 Coding 任务时加载"
        : op === "remove" ? "已移除" : op === "disable" ? "已停用" : "已启用" };
  }

  // Serialize edits from concurrent shell calls. Approval happens first. A
  // disabled target is checked again in the existing private execution pipeline.
  let tail: Promise<unknown> = Promise.resolve();
  const groups: HostGroup[] = [];
  const usage = (kind: Kind, op: string) => syntax(kind, op, allowed(kind, op));
  for (const kind of Object.keys(verbs) as Kind[]) {
    const commands = verbs[kind].filter(op => allowed(kind, op).length).map(op => ({
      command: op, summary: hints[op],
      tool: defineTool({
        name: "pa_ext_" + kind + "_" + op,
        description: usage(kind, op) + "\n" + hints[op] + (bySource(op) ? "。来源相对宿主清单目录。" : ""),
        parameters: { target: { type: "string", required: true }, value: { type: "string" } },
        output: { schema: { type: "string" }, render: (_, text) => [{ type: "text", text }] },
        async execute(args, exec) {
          const job = tail.then(() => execute(kind, op, args as Input, exec.signal));
          tail = job.catch(() => {});
          try { return JSON.stringify(await job); }
          catch (error) {
            if (error instanceof ManagementError) throw error;
            throw Error("管理操作失败，请核对授权来源、文件和服务可用性");
          }
        },
      }),
    }));
    if (commands.length) groups.push({ name: kind, summary: labels[kind], commands });
  }

  return {
    groups,
    handles: (command: string) => Object.hasOwn(verbs, command.split(" ")[0]),
    usage: (command: string) => {
      const [kind, op] = command.split(" ");
      return usage(kind as Kind, op);
    },
    prepare(command: string, rest: string[], stdin?: string): Prepared | undefined {
      const [root, op] = command.split(" ");
      const kind = root as Kind;
      const { input, tool, params } = parse(kind, op, rest, stdin);
      if (!allowed(kind, op, input.target).length) return;
      if (op === "list" || op === "search") return { args: input };
      const rule = resolve(kind, op, input);
      if (!rule) return;
      if (op !== "call") return { args: input };
      const target = roles.resolve(rule, tool);
      if (!target) return;
      return { target, args: JSON.parse(params ?? "{}") };
    },
  };
}
