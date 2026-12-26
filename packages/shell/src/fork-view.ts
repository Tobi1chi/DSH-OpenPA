import type { Agent } from "@deepseek-ai/dsh-agent";
import type { Context } from "@deepseek-ai/cordis";
import type { ContextFormed, RequestMessage, ToolSchema } from "@deepseek-ai/dsh-llm";
import { compactEntrypoint } from "./presentation.ts";

export const cliEntries = new Set(["shell", "coding", "browser", "send_message", "im_send"]);

export function entrypoints(tools: readonly ToolSchema[] | undefined, cli: boolean) {
  return cli ? tools?.filter((t) => cliEntries.has(t.name)).map(compactEntrypoint) : tools?.slice();
}

// A view contains wire schemas only. Never register any of these definitions
// on the child, pass a parent's toolSet to a tool, or use a schema as a grant.
export function declarationViews(ctx: Context) {
  const published = new WeakMap<Agent, readonly ToolSchema[]>();
  return {
    publish(root: Agent, tools: readonly ToolSchema[] | undefined) {
      published.set(root, tools ?? []);
    },
    async forFork(root: Agent, cli: boolean) {
      const last = published.get(root);
      if (last) return last;
      // Heartbeat, Recall and Dream may run before Main's first model call.
      // Ask DSH for a real, ordered, condition-filtered header. Do not take
      // all registered definitions (those include private Dream operations).
      const modelSelection = root.model.current();
      const prompts = ctx.get("systemPrompt");
      if (!modelSelection || !prompts) return;
      const signal = new AbortController().signal;
      const toolSet = await ctx.tools.resolve({ agent: root, modelSelection, signal });
      try {
        const { tools } = await prompts.assemble({ agent: root, scope: root, toolSet, modelSelection, signal });
        return published.get(root) ?? entrypoints(tools, cli);
      } finally {
        toolSet.dispose();
      }
    },
  };
}

// The common part stays in the root's order. If a native branch has local
// tools (e.g. transaction-bound Dream tools), preserve them after the prefix.
// A same-named local override with a changed input schema must remain usable.
export function forkDeclarations(
  root: readonly ToolSchema[] | undefined,
  local: readonly ToolSchema[] | undefined,
) {
  if (!root) return local?.slice();
  const extra = new Map(local?.map((t) => [t.name, t]));
  const common = root.map((schema) => {
    const actual = extra.get(schema.name);
    extra.delete(schema.name);
    return actual && JSON.stringify(actual.parameters) !== JSON.stringify(schema.parameters) ? actual : schema;
  });
  return [...common, ...extra.values()];
}

// Sibling branches share one history and differ only in their task. The
// Codex backend reuses that history when just the last message is new, so the
// environment and notices that follow a task join it, with the task at the end.
export function foldForkTask(messages: readonly RequestMessage[]): RequestMessage[] {
  const out: RequestMessage[] = [];
  let task: RequestMessage | undefined;
  let setup: RequestMessage["content"] = [];
  const flush = () => {
    if (task) out.push(setup.length ? { ...task, content: [...setup, ...task.content] } as RequestMessage : task);
    task = undefined;
    setup = [];
  };
  for (const m of messages) {
    const kind = m.id === undefined ? undefined : (m.source as { kind: string } | undefined)?.kind;
    if (task && m.role === "user" && (m.id === undefined || kind === "runtime-context") && m.content.every(b => b.type === "text")) {
      for (const b of m.content) if (b.type === "text") setup = [...setup, { ...b, text: b.text + "\n\n" }];
      continue;
    }
    flush();
    if (m.role === "user" && kind === "pa-fork-task") task = m;
    else out.push(m);
  }
  flush();
  return out;
}

const guidance = '\n\nTo message other agents, use send_message({ agent: "<agent-name>", message: "..." }).';

// DSH repeats the complete environment if just one tool hint disappears.
// Project only that known change. File policy, approval, cwd, agent identity,
// new/unrecognized sections and any unstructured messages always survive.
export function forkReminders(messages: readonly RequestMessage[]): RequestMessage[] {
  let previous: readonly { name: string; text: string }[] | undefined;
  return messages.map((m) => {
    if (m.role !== "user" || m.id === undefined) return m;
    // The loop's internal source map isn't re-exported in DSH 0.2.2-rc.5.
    const source = m.source as { kind: string } & ContextFormed;
    if (source.kind !== "runtime-context") return m;
    const old = previous;
    previous = source.form === "snapshot" ? source.sections : undefined;
    const current = previous;
    if (
      !old ||
      !current ||
      old.length !== current.length ||
      m.content.length !== 1 ||
      m.content[0].type !== "text"
    )
      return m;
    let lostHint = false;
    for (const [i, section] of current.entries()) {
      const prior = old[i];
      if (prior.name !== section.name) return m;
      if (prior.text === section.text) continue;
      if (section.name !== "subagent:identity" || prior.text !== section.text + guidance) return m;
      lostHint = true;
    }
    if (!lostHint) return m;
    return { ...m, content: [{ type: "text", text: "本分支无 send_message 权限。" }] };
  });
}
