import type { Context } from "@deepseek-ai/cordis";
import { isModelInvocable, type SkillSummary } from "@deepseek-ai/dsh-skill";
import { defineTool } from "@deepseek-ai/dsh-tools";
import type { ShellCommand } from "./commands.ts";

// Main has no native skill tool. Offer the guides that installed plugins ship,
// so each one arrives and leaves with its plugin. Project, user and managed
// skills carry another source and keep their own approval path.
const packaged = (skill: SkillSummary) => skill.source === "bundled" && isModelInvocable(skill);

export function packagedGuide(ctx: Context): ShellCommand {
  return {
    command: "guide", summary: "已装插件的使用技能",
    tool: defineTool({
      name: "pa_ext_guide",
      description: "pa guide 列出已装插件附带的技能。传 name 读取正文。",
      parameters: { name: { type: "string", description: "技能名，如 phone-rules" } },
      output: { schema: { type: "string" }, render: (_, text) => [{ type: "text", text }] },
      async execute({ name }, { signal }) {
        const skills = (await ctx.get("skills")?.list({ signal }) ?? []).filter(packaged);
        if (!name) return skills.map(s => s.name + "：" + s.description).join("\n") || "没有附带的技能。";
        const skill = skills.some(s => s.name === name) && await ctx.get("skills")?.get(name, { signal });
        if (!skill || !packaged(skill)) throw Error("没有这个技能，用 pa guide 查看可读的名称");
        return skill.content;
      },
    }),
  };
}
