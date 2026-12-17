import type { Agent } from "@deepseek-ai/dsh-agent";
import { BasicCompactionEngine } from "@deepseek-ai/dsh-compaction-basic";

export interface ContextSource {
  openCards(): string;
  fresh?: string;
}
export const contextSources = new Map<string, ContextSource>();

export default class PaCompactionEngine extends BasicCompactionEngine {
  static override inject = BasicCompactionEngine.inject;
  static override Config = BasicCompactionEngine.Config;

  protected override async summarize(
    input: Parameters<BasicCompactionEngine["summarize"]>[0], agent: Agent, signal?: AbortSignal,
  ): ReturnType<BasicCompactionEngine["summarize"]> {
    const source = contextSources.get(String(agent.session.id));
    if (source?.fresh !== undefined) {
      return { summary: [{ type: "text", text: source.fresh }], provider: "pa-agentmsg", model: "none" };
    }
    const service = agent.ctx.get("paCognition" as never) as {prepare(agent: Agent): {boundary:number}|undefined} | undefined;
    const boundary = service?.prepare(agent)?.boundary;
    if (boundary) {
      const visible = new Set(agent.session.snapshotEvents().slice(boundary).map(e=>agent.session.deriveEventMessage(e)?.id));
      const messages = input.messages.filter(m=>m.role==="system" || visible.has(m.id));
      if (!messages.some(m=>m.role!=="system")) return { summary: [], provider:"pa-agentmsg",model:"none" };
      input = {...input,messages};
    }
    const result = await super.summarize(input, agent, signal);
    const cards = source?.openCards();
    return cards ? { ...result, summary: [...result.summary, { type: "text", text: `【没结束的事】\n${cards}` }] } : result;
  }
}
