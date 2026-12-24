import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import type { ToolSchema } from "@deepseek-ai/dsh-llm";

type Contract = { entry: string; params: string; output: string; behavior: string };
export type Contracts = Record<string, Contract>;
export type CommandContracts = Record<string, { summary: string; signature: string }>;

// One label and opaque revision per visible plugin root, even if many
// subcommands changed. A new day re-advertises the available roots.
export function commandChanges(last: CommandContracts | undefined, current: CommandContracts) {
  const lines: string[] = [];
  for (const [command, entry] of Object.entries(current)) {
    const prior = last && Object.hasOwn(last, command) ? last[command] : undefined;
    if (prior?.signature === entry.signature) continue;
    const verb = prior ? "更新" : last ? "新增" : "可用";
    lines.push(verb + " pa " + command + " --help（" + entry.summary + "）");
  }
  for (const command of Object.keys(last ?? {})) {
    if (!Object.hasOwn(current, command)) lines.push("移除 pa " + command);
  }
  if (!lines.length) return "";
  const rest = lines.length > 3 ? "，另有 " + (lines.length - 3) + " 项，见 pa --help" : "";
  return "【扩展命令】" + lines.slice(0, 3).join("、") + rest;
}
export function contract(t: ToolSchema, entry: string, output: unknown, version = ""): Contract {
  return { entry, params: JSON.stringify(t.parameters), output: JSON.stringify(output ?? null), behavior: version };
}
export function changes(previous: Contracts | undefined, current: Contracts, changeset: Record<string,string> = {}) {
  if (!previous) return "";
  const lines: string[] = [];
  for (const [id, now] of Object.entries(current)) {
    const old = previous[id];
    const help = now.entry.startsWith("pa ") ? now.entry + " --help" : "当前工具定义";
    if (!old && changeset[id]) lines.push(changeset[id]);
    if (!old) {
      if (!changeset[id]) lines.push("新增 " + now.entry + "，详见 " + help);
    }
    else {
      const updates = [];
      if (old.entry !== now.entry) updates.push(old.entry + " 改用 " + now.entry + (now.entry.startsWith("pa ") ? "，原参数以 JSON 对象传入" : ""));
      if (old.params !== now.params) {
        const before = JSON.parse(old.params).properties ?? {};
        const after = JSON.parse(now.params).properties ?? {};
        const fields = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter(k =>
          /^[\w-]+$/.test(k) && JSON.stringify(before[k]) !== JSON.stringify(after[k]));
        updates.push("参数或默认值变化 " + fields.join("、"));
      }
      if (old.output !== now.output) updates.push("返回结构变化");
      if (old.behavior !== now.behavior) updates.push("行为版本更新");
      if (updates.length) lines.push(now.entry + "：" + updates.join("，") + "。详见 " + help);
    }
  }
  for (const [id, old] of Object.entries(previous)) {
    if (!Object.hasOwn(current, id)) lines.push(changeset[id] ?? "移除 " + old.entry + "，停止使用，查看" + (old.entry.startsWith("pa ") ? " pa --help" : "当前工具清单"));
  }
  return lines.length ? "工具更新\n" + lines.join("\n") : "";
}

export function delivery(file?: string, inherited?: Contracts) {
  let last: Contracts | undefined = file && existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : inherited;
  return {
    snapshot: () => last,
    notice: (current: Contracts, updates?:Record<string,string>) => changes(last, current, updates),
    commit(current: Contracts) {
      if (JSON.stringify(last) === JSON.stringify(current)) return;
      if (file) {
        writeFileSync(file + ".tmp", JSON.stringify(current), { mode: 0o600 });
        renameSync(file + ".tmp", file);
      }
      last = current;
    },
  };
}
