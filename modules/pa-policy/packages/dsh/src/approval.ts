import type { Context } from "@deepseek-ai/cordis";
import Schema from "@deepseek-ai/schemastery";

/** 哪些动作执行前要先问用户。付款固定要问，不在开关里。 */
export interface ApprovalRules {
  externalMail: boolean;
  submitForm: boolean;
  browserLogin: boolean;
  deleteFile: boolean;
}
export type ApprovalAction = keyof ApprovalRules | "payment";

export const defaultApprovalRules: ApprovalRules = { externalMail: true, submitForm: true, browserLogin: true, deleteFile: false };

export const ApprovalRules = Schema.object({
  externalMail: Schema.boolean().default(true),
  submitForm: Schema.boolean().default(true),
  browserLogin: Schema.boolean().default(true),
  deleteFile: Schema.boolean().default(false),
}).default(defaultApprovalRules).volatile();

export type ApprovalConfig = Partial<ApprovalRules> | { get(): ApprovalRules };

export function approvalCheck(config?: ApprovalConfig) {
  return (action: ApprovalAction): boolean => {
    if (action === "payment") return true;
    const rules = config && ("get" in config && typeof config.get === "function" ? config.get() : config as Partial<ApprovalRules>);
    return rules?.[action] ?? defaultApprovalRules[action];
  };
}

/** 常见的 shell 删除命令。是提示用的启发式，不是 shell 解析器。 */
export function removesFiles(tool: string, args: unknown): boolean {
  if (tool !== "shell" && tool !== "bash" && tool !== "pwsh" || typeof args !== "object" || args === null) return false;
  const command: unknown = Reflect.get(args, "command");
  return typeof command === "string" &&
    /(?:^|[;&|\n(]|\b(?:then|do|else|sudo|command|env)\s+)\s*(?:[\w./-]*\/)?(?:rm|rmdir|unlink|trash|Remove-Item|del)(?=\s|$)|\bfind\s+[^\n;&|]*\s-delete(?=\s|$)/i.test(command);
}

export function installDeleteApproval(ctx: Context, needsApproval: (action: ApprovalAction) => boolean) {
  ctx.on("tools/pre-execute", async (exec, next) => {
    const downstream = await next();
    if (!needsApproval("deleteFile") || !removesFiles(exec.name, exec.arguments)
      || downstream.kind === "deny" || downstream.kind === "cancel" || downstream.kind === "ask") return downstream;
    const zh = "允许执行这条删除文件的命令？";
    return { kind: "ask", reason: zh, displayReason: { en: "Allow this file deletion command?", zh } };
  });
}
