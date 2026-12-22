import type { Context } from "@deepseek-ai/cordis";
import type { Agent } from "@deepseek-ai/dsh-agent";
import { defineTool } from "@deepseek-ai/dsh-tools";
import { AgentmsgError, type Core } from "@pa-agentmsg/core";
import { allowHistory, type HistoryAccess } from "./autonomy.ts";

const string = { type: "string" } as const;
const required = { ...string, required: true } as const;
const output = { schema: string, render: (_: unknown, text: string) => [{ type: "text" as const, text }] };
const clip = (text: string, max: number) => [...text].length > max ? [...text].slice(0, max).join("") + "…" : text;

function attempt(run: () => string) {
  try { return run(); }
  catch (error) { if (error instanceof AgentmsgError) return error.message; throw error; }
}

/** Nightly tools to look over open cards and tidy the ones whose work is over. */
export function mountDreamCards(scope: Context, core: Pick<Core, "reviewCards" | "tidyCard">, owner?: Agent) {
  const options = owner ? {when: ({agent}: {agent:Agent}) => agent === owner} : undefined;
  scope.tools.register(Object.assign(defineTool({
    name: "cards_review",
    description: "看还开着的现状卡，每张带最近三条消息。长期清单不在这里。",
    parameters: {}, output,
    async execute() {
      const cards = core.reviewCards().map(c => ({
        ...c, known: clip(c.known, 600), recent: c.recent.map(m => ({ ...m, body: clip(m.body, 200) })),
      }));
      return cards.length ? JSON.stringify(cards) : "没有开着的现状卡。";
    },
  }), { readOnly: true }), options);
  scope.tools.register(defineTool({
    name: "card_close",
    description: "给已经办完、过时或被别的卡取代的现状卡结案。reason 写一句依据，会写进卡的进度。用户自己的承诺卡不能在这里结案。",
    parameters: { topic: { ...required, description: "话题编号" }, reason: { ...required, description: "结案依据" } }, output,
    async execute({ topic, reason }) {
      if (!reason.trim()) return "写一句结案依据。";
      return attempt(() => `${core.tidyCard(topic, { close: reason }).id} 已结束。`);
    },
  }), options);
  scope.tools.register(defineTool({
    name: "card_retitle",
    description: "现状卡的目标截断了或写错了，改写成一句完整的话。",
    parameters: { topic: { ...required, description: "话题编号" }, goal: { ...required, description: "新的目标" } }, output,
    async execute({ topic, goal }) {
      if (!goal.trim()) return "写一句这个话题要办什么。";
      return attempt(() => `${core.tidyCard(topic, { goal }).id} 的目标已改。`);
    },
  }), options);
}

async function dreamProjects(scope: Context, core: Core, agent: Agent) {
  const fork = scope.get("paFork");
  const info = fork?.info(agent);
  if (info?.role !== "dream" || info.parentId !== "pa-main") return;
  const parent = scope.agents.get(info.parentId);
  const memory = scope.get("paCognition" as never) as HistoryAccess | undefined;
  if (!parent || !memory) return;
  const authorized = () => scope.agents.get(info.parentId) === parent && fork?.info(agent) === info
    && scope.tools.get("discussion", parent) && scope.tools.get("dream_topic", agent);
  if (!authorized()) return;
  const accepted = new Map<string, string>();
  for (const { topic, title } of core.forum.projects()) {
    if (await allowHistory(memory, [title])) accepted.set(topic, title);
  }
  if (!authorized()) return;
  return core.forum.projects().filter(p => accepted.get(p.topic) === p.title)
    .map(({ topic, title }) => ({ topic, title: clip(title, 120) }));
}

export function mountBrief(scope:Context,core:Core,main:string,date?:string,allowed?:(a:Agent)=>boolean,
  updates?:(agent:Agent)=>Promise<unknown>){
  scope.tools.register(defineTool({
    ...(date?{
      name:"dream_brief",
    }:{
      name:"morning_brief",
    }),description:date?"空参数查看待看。提供 body、items（待看编号数组）保存备稿。":"查看待看与晨报草稿。单独传 updates=true 查跨来源线索，不生成或发送晨报。",
    parameters:{body:string,items:{type:"array",items:string},
      ...updates?{updates:{type:"boolean" as const,description:"用户邀请回顾新进展时查过去一天的同主题索引。正文按需回读。"}}:{}},output,
    async execute({body,items,updates:links},{agent}){
      if(allowed&&(!agent||!allowed(agent)))throw Error("未授权");
      if (links) {
        if (!agent || !updates || body !== undefined || items !== undefined) throw Error("单独使用 updates，限主会话");
        return `相关外部资料索引，仅供核对。\n${JSON.stringify(await updates(agent)).replaceAll("<","\\u003c")}`;
      }
      return JSON.stringify(core.brief(date??"9999-12-31",date?body:undefined,items));
    }
  }),allowed?{when:({agent})=>allowed(agent)}:undefined);
  if(date)scope.tools.register(defineTool({
    name:"dream_topic",description:"浏览共享主题和修订。archive 填本页消息 ID。projects 仅列内部项目编号与标题。",parameters:{topic:string,after:{type:"integer"},archive:string},output,
    async execute({topic,after,archive},{agent}){
      if (allowed && (!agent || !allowed(agent))) throw Error("未授权");
      const result=core.forum.execute(main,{op:topic?"read":"ls",topic,after:after??0},true);
      if(archive){
        const m=(result as {updates?:{id:string;from:string;body:string;createdAt:number}[]}).updates?.find(x=>x.id===archive);
        if(!m)throw Error("消息不可用");
        const observe=scope.get("paExperience" as never) as ((data:object)=>unknown)|undefined;
        if(!observe)throw Error("记忆服务未加载");
        return JSON.stringify(observe({source:"discussion",event:topic+"/"+m.id,at:new Date(m.createdAt).toISOString(),author:m.from,trust:"system",text:"协作意见 "+topic+"/"+m.id+" "+m.from+" "+m.body.slice(0,800)})??"来源已排除");
      }
      const projects = !topic && agent && allowed ? await dreamProjects(scope, core, agent) : undefined;
      return JSON.stringify(projects?.length ? { ...result as object, projects } : result);
    }
  }),allowed?{when:({agent})=>allowed(agent)}:undefined);
}
