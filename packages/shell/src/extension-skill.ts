import { readFile, realpath } from "node:fs/promises";
import { join, resolve } from "node:path";
import type { Context } from "@deepseek-ai/cordis";
import { FileSystemSkillProvider } from "@deepseek-ai/dsh-skill-filesystem";
import { defineTool } from "@deepseek-ai/dsh-tools";
import type { ShellCommand } from "./commands.ts";

const root = resolve(import.meta.dirname, "../../../.agents/skills");
const name = "openpa-extend";
const directory = join(root, name);
const files = [
  "SKILL.md", "references/commands.md", "references/sense.md", "references/install.md", "references/management.md",
  "assets/ha/package.json", "assets/ha/cordis.patch.yml", "assets/ha/plugin.mjs",
];

// Workers can start outside the checkout. Mount just this bundled skill,
// with DSH's normal discovery precedence and resource directory.
export function extensionGuide(ctx: Context): ShellCommand {
  ctx.inject(["skills"], scope => {
    scope.skills.registerProvider(control => {
      const provider = new FileSystemSkillProvider(scope, control, {
        providerName: "pa-shell", bundledSkillDir: root, includeDefaultRoots: false, watch: false,
      });
      return {
        name: provider.name,
        async list(options) {
          const found = await provider.list(options);
          const { candidates, complete } = Array.isArray(found) ? { candidates: found, complete: true } : found;
          return { candidates: candidates.filter(skill => skill.name === name), complete };
        },
        get: (candidate, options) => provider.get(candidate, options),
      };
    });
  });

  // Main has no native skill tool under the shipping allowlist. Never resolve
  // an arbitrary working-directory skill or a user-supplied filesystem path here.
  return {
    command: "extend", summary: "扩展开发指南 openpa-extend",
    tool: defineTool({
      name: "pa_ext_extend",
      description: "pa extend 读取扩展开发技能。传 file 读取随附参考或虚拟设备样例。",
      parameters: { file: { type: "string", enum: files } },
      output: { schema: { type: "string" }, render: (_, text) => [{ type: "text", text }] },
      async execute({ file = "SKILL.md" }, { signal }) {
        if (!files.includes(file)) throw Error("请用 pa extend --help 查看资源");
        const path = join(directory, file);
        if (await realpath(path) !== path) throw Error("技能资源路径已改变");
        return readFile(path, { encoding: "utf8", signal });
      },
    }),
  };
}
