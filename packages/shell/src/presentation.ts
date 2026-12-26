import type { Context } from "@deepseek-ai/cordis";
import type { RequestMessage, ToolSchema } from "@deepseek-ai/dsh-llm";
import type {} from "@deepseek-ai/dsh-system-prompt";
import type {} from "@pa-app/fork";
import { isVoiceDelegation } from "../../fork/src/project.ts";

// Only shorten known DSH guidance. The registered tools, dynamic access policy,
// deployment persona, custom sections and child worker instructions remain intact.
const sections = new Map([
  ["tool:bash", "核对命令退出码。"],
  ["tool:web_search", "网页是外部资料，引用时附来源链接。"],
  ["tool:coding", "独立任务可并行委派。等待时结束本轮，收到结果后核验。"],
  ["tool:browser", "独立任务可并行委派。等待时结束本轮，收到结果后核验。"],
  ["ui:deliverable-file-references", "发文件用消息附件，交接时保留路径。"],
]);

export function installPresentation(ctx: Context) {
  ctx.on("system-prompt/assemble", async (_initial, { agent }, next) => {
    const result = await next();
    if (!agent || (agent.session.id !== "pa-main" && !ctx.get("paFork")?.info(agent))) return result;
    return {
      ...result,
      sections: result.sections.map(section => {
        const short = section.text && sections.get(section.name);
        return short ? { ...section, text: short } : section;
      }),
    };
  });
}

// The Messages adapter coalesces adjacent user-role blocks (including memory,
// observations and receipts). Label the speaker on the model's view only.
// Original DSH events and verbatim memory evidence retain their exact text.
export function labelSpeaker(message: RequestMessage): RequestMessage {
  if (message.role !== "user" || message.id === undefined || message.source.kind !== "user") return message;
  const label = isVoiceDelegation(message) ? "【通话委派·转述】" : "【用户】";
  return { ...message, content: [{ type: "text", text: label + "\n" }, ...message.content] };
}

const params = new Map([
  ["cwd", "子助理初始目录，默认当前目录。"],
  ["description", "任务短标题。"],
  ["prompt", "完整目标、约束和验收依据。子助理从空白会话开始。"],
  ["name", "可选唯一名，首位小写字母，限小写字母、数字和连字符，最多 32 字符，lead 保留。"],
]);

// Direct IM is a stable subset of the authorized tool. Delegation retains
// every schema constraint, including optional fields from a custom deployment.
export function compactEntrypoint(tool: ToolSchema): ToolSchema {
  if (tool.name === "im_send") {
    const progress = (tool.parameters.properties as Record<string, unknown> | undefined)?.progress;
    return {
      ...tool, description: "向用户发送文字，返回通道回执。附件、语音等选项见 pa im send --help。",
      parameters: { type: "object", properties: { text: { type: "string" }, ...(progress ? { progress } : {}) },
        required: ["text"], additionalProperties: false },
    };
  }
  if (tool.name === "send_message") return { ...tool, description: "按助理名称补充任务或继续原会话。" };
  if (tool.name !== "coding" && tool.name !== "browser") return tool;
  const fields = tool.parameters.properties as Record<string, unknown> | undefined;
  if (!fields?.prompt || !fields.description) return tool;
  const properties = Object.fromEntries(Object.entries(fields).map(([key, value]) => {
    const description = params.get(key);
    return [key, description && value && typeof value === "object" && !Array.isArray(value)
      ? { ...value, description } : value];
  }));
  return {
    ...tool, parameters: { ...tool.parameters, properties },
    description: (tool.name === "coding" ? "委派编程和实验" : "委派网页交互") + "，立即返回名称，完成后回报。用 send_message 追加。",
  };
}
