import { randomUUID } from "node:crypto";
import type { Context } from "@deepseek-ai/cordis";
import type { Agent } from "@deepseek-ai/dsh-agent";
import { ToolCallId, type ToolSchema } from "@deepseek-ai/dsh-llm";
import { defineTool, type ToolRunContext } from "@deepseek-ai/dsh-tools";
import { dreamTools } from "./dream.ts";

// A single, stable way to describe native operations that do not exist on
// Main's header. A restricted Watch has no shell. A native Dream has private
// transaction tools. Neither needs to publish its own schemas to other roles.
const name = "pa_branch";
function makeTool(execute: (input: { tool: string; json?: string }, exec: ToolRunContext) => Promise<string>) {
  return defineTool({
    name,
    description: "仅用于当前分支列出的专用操作。tool 填操作名，json 传对象字符串，省略 json 查参数。",
    parameters: { tool: { type: "string", required: true }, json: { type: "string" } },
    output: { schema: { type: "string" }, render: (_, text: string) => [{ type: "text", text }] },
    execute,
  });
}
// Only these three schema fields are public. Main receives no registration.
const descriptor = makeTool(async () => {
  throw Error("分支专用");
});
const schema: ToolSchema = { name, description: descriptor.description, parameters: descriptor.parameters };
export function withBranchSchema(tools: readonly ToolSchema[] | undefined) {
  if (!tools?.length || tools.some((t) => t.name === name)) return tools?.slice();
  return [...tools, schema];
}

const read = ["memory_deep_search", "source_read", "web_search", "pa_read"];
const night = [
  ...dreamTools,
  "dream_topic",
  "dream_brief",
  "surfacing_yesterday",
  "surfacing_mark",
  "cards_review",
  "card_close",
  "card_retitle",
  "calendar",
  "todo",
  "journal_read",
  "memory_deep_search",
  "source_list",
  "source_search",
  "source_read",
];

export function mountBranchTool(
  ctx: Context,
  agent: Agent,
  role: string,
  header: readonly ToolSchema[],
  finished: () => boolean,
  observed: (name: string, text: string) => void,
) {
  const shared = new Set(header.map((t) => t.name));
  if (shared.has(name) || ctx.tools.get(name, agent)) return;
  // An alias needs BOTH a built-in operation AND the original grant.
  // Only transport specialist tools absent from the common declarations.
  const candidates = role === "dream" ? night : role === "recall" ? ["memory_deep_search"] : read;
  const eligible = new Set(candidates.filter((t) => !shared.has(t)));
  if (!eligible.size) return;
  agent.ctx.tools.register(
    makeTool(async (input, exec) => {
      if (exec.agent !== agent || !exec.toolSet || !eligible.has(input.tool) || finished())
        throw Error("当前分支没有此操作");
      const def = ctx.tools.executable(input.tool, agent, exec.toolSet);
      if (!def) throw Error("操作不可用");
      if (input.json === undefined)
        return JSON.stringify({ description: def.description, parameters: def.parameters });
      const args: unknown = JSON.parse(input.json);
      if (!args || typeof args !== "object" || Array.isArray(args)) throw Error("需要 JSON 对象");
      const batch = await ctx.tools.execute({
        agent,
        toolSet: exec.toolSet,
        signal: exec.signal,
        calls: [
          { type: "tool-call", name: input.tool, id: ToolCallId(randomUUID()), arguments: JSON.stringify(args) },
        ],
      });
      for (const additional of batch.additionalContexts) exec.deferContext(additional);
      if (batch.concluded) exec.concludeTurn();
      const result = batch.results[0].result;
      const text = result.content.map((b) => (b.type === "text" ? b.text : "")).join("\n");
      if (result.isError) throw Error(text || "操作未完成");
      if (role === "dream") observed(input.tool, text);
      return text;
    }),
    { when: ({ agent: caller }) => caller === agent && !finished() },
  );
  return (tools: readonly ToolSchema[] | undefined) => {
    if (!tools?.some((t) => t.name === name)) return;
    const operations = tools.filter((t) => eligible.has(t.name)).map((t) => t.name);
    return { operations, local: tools.filter((t) => t.name !== name && !eligible.has(t.name)) };
  };
}
