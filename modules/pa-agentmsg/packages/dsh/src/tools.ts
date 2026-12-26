import type { Context } from "@deepseek-ai/cordis";
import type { Agent } from "@deepseek-ai/dsh-agent";
import { defineTool, type ParameterSchemaSpec, type InferArgs } from "@deepseek-ai/dsh-tools";
import { AgentmsgError, cardHeading, localTimeFormatter, messageFormat, messageText, type Core } from "@pa-agentmsg/core";
import { activeProject } from "./autonomy.ts";

const string = (description: string) => ({ type: "string", description } as const);
const required = (description: string) => ({ ...string(description), required: true } as const);
const strings = (description: string) => ({ type: "array", description, items: { type: "string" } } as const);
const boolean = (description: string) => ({ type: "boolean", description } as const);
const choices = (entries: ReadonlyMap<string, { hint?: string }>) =>
  [...entries].map(([name, entry]) => entry.hint ? `${name}（${entry.hint}）` : name).join("、");

export function registerTools(ctx: Context, core: Core, identify: (agent: Agent) => string | undefined, timeZone: string,
  format = messageFormat({}), main = "main", inherited: (agent: Agent) => boolean = () => false) {
  const display = localTimeFormatter(timeZone);
  const object = (description: string) => ({ type: "object", additionalProperties: true, description } as const);
  const device = { node: string("节点 ID。只有一个手机时可省略") };
  const program = {
    ...device, id: string("程序或自动化 ID"),
    action: string("list、deploy、read、run、enable、disable、logs、rollback、remove"),
    permissions: strings("在手机授权内声明此程序所用能力，例如 phone.battery、storage、report、wake"),
    args: object("执行入口参数"), enabled: boolean("是否启用"),
  };
  async function edge(agent: string, tool: string, args: object) {
    if (agent !== main) return "只有主 PA 可以管理手机节点。";
    const bridge = ctx.get("paMobileEdge") as { invoke(tool:string,args:object): Promise<unknown> } | undefined;
    if (!bridge) return "手机节点服务未启动。";
    const reply = await bridge.invoke(tool,args);
    return '<external-content source="mobile-edge" trust="untrusted">\n' +
      JSON.stringify(reply).replaceAll("<","\\u003c") + "\n</external-content>";
  }
  function register<const P extends ParameterSchemaSpec>(
    name: string, description: string, parameters: P, call: (agent: string, args: InferArgs<P>, detached: boolean) => string | Promise<string>,
  ) {
    return ctx.tools.register(defineTool({
      name, description, parameters,
      output: { schema: { type: "string" }, render: (_args, text) => [{ type: "text", text }] },
      async execute(args, exec) {
        const detached = !!exec.agent && inherited(exec.agent);
        // Voice still addresses Main through its own registered call identity.
        const sender = exec.agent && identify(exec.agent);
        const agent = detached && !(name === "send" && sender) ? main : sender;
        if (!agent) return "这个会话没有加入 PA。";
        const cleaned = Object.fromEntries(Object.entries(args).filter(([key, value]) =>
          name === "watch" && ["source", "condition", "filter", "expires"].includes(key) ||
          parameters[key]?.required || !(typeof value === "string" && !value.trim() || Array.isArray(value) && !value.length),
        )) as InferArgs<P>;
        try { return call(agent, cleaned, detached); }
        catch (error) { if (error instanceof AgentmsgError) return error.message; throw error; }
      },
    }), { when: ({ agent }) => inherited(agent) || identify(agent) !== undefined });
  }
  return [
    register("send", "在话题里发消息。答复可以带上原消息编号。", {
      topic: required("话题编号"), to: string("助理编号、名字或 can:能力，留空发给话题"),
      type: string(`消息用途，可留空。已设置：${choices(format.kinds)}`),
      body: required("正文"), refs: strings("相关资料编号"), reply_to: string("原消息编号"),
      status: string(`答复状态，可留空。已设置：${choices(format.statuses)}`),
      deadline: string("截止时间，例如 +30m"), urgent: boolean("要不要马上叫醒对方"), options: strings("给对方的选项"),
      ...Object.fromEntries([...format.fields].map(([key, hint]) => [key, string(hint)])),
    }, (agent, args, detached) => {
      const sent = core.send(agent, args, detached);
      return sent.note ?? (sent.duplicate ? `${sent.id} 已经发过了。` : `已发 ${sent.id}（${sent.topic}）。`);
    }),
    register("raise", "卡住时说明原因和需要什么，交给上一位处理。", {
      kind: string("情况类型，自由填写"), reason: required("卡在哪里"), need: string("需要什么"),
      done: string("已经做了什么"), refs: strings("相关资料编号"),
      request: string("对应的消息编号，例如 m-5"),
    }, (agent, args, detached) => {
      const raised = core.raise(agent, args, detached);
      return raised.note ?? `已 raise ${raised.id}。`;
    }),
    register("open_topic", "创建或加入现状卡。打扰规则填 key=attention-rules 和 known，用户承诺填 commitment、refs 和 cause。", {
      goal: required("要办的事"), with: strings("一起办的助理"), owner: string("负责人"),
      key: string("固定编号"), known: string("已经知道的事"), next: string("下一步"),
      waiting: string("在等什么"), deadline: string("截止时间，例如 +2h"), force: boolean("另开一个话题"),
      refs:strings("承诺的来源引用"),commitment: boolean("是否为用户自己的承诺、截止或约定，由主 PA 负责"),
      cause: string("触发这次处理的收件箱消息编号"),
    }, (agent, args, detached) => {
      const opened = core.openTopic(agent, args, detached);
      if (args.commitment && opened.existing && args.known && opened.card.known !== args.known)
        return `已存在 ${opened.topic}（现状卡 v${opened.card.version}）。本次条件未写入。先核对，同一事项用 update_card，不同事项用具体新目标和 force=true 另开。`;
      const hint = opened.unnotified ? "还没通知任何人；要对方动手就用 send 发 request。" : "";
      return `${opened.existing ? "已加入" : "已开"} ${opened.topic}（现状卡 v${opened.card.version}）。${hint}`;
    }),
    register("read_topic", "查看话题的现状卡和消息，或列出自己还在跟的话题。", {
      topic: string("话题编号"), after: string("从这条消息之后开始看"),
      limit: { type: "integer", description: "最多看几条" },
    }, (agent, args) => {
      const view = core.readTopic(agent, args);
      const now = Date.now();
      const clock = (at: number) => display(at, now);
      return "topics" in view ? view.topics.map(c => `${cardHeading(c)} · v${c.version} ${c.status}`).join("\n") || "手上没有未结束的话题。"
        : [
          `${cardHeading(view.card)} · 现状卡 v${view.card.version} · ${view.card.status}`,
          `负责人 ${view.card.owner}｜已知 ${view.card.known || "—"}｜下一步 ${view.card.next || "—"}｜在等 ${view.card.waiting || "—"}｜截止 ${view.card.deadline ? clock(Date.parse(view.card.deadline)) : "—"}`,
          ...view.messages.map(m => messageText(m, agent, id => id, clock, now)),
        ].join("\n");
    }),
    register("update_card", "更新话题进展。先读一下当前版本。", {
      topic: required("话题编号"), version: { type: "integer", required: true, description: "当前版本" },
      goal: string("目标"), status: string("进度"), owner: string("负责人"), known: string("已经知道的事；写「无」可清除"),
      next: string("下一步；写「无」可清除"), waiting: string("在等什么；写「无」可清除"),
      deadline: string("截止时间，例如 +1d；写「无」可清除"),
      reviewAt: string("承诺卡的下次复查时间，例如 +7d，原截止时间保留"),
      refs:strings("承诺的来源引用"),commitment: boolean("主 PA 接手用户自己的承诺、截止或约定时标上"),
      close: boolean("结案"),
      cause: string("触发这次处理的收件箱消息编号"),
    }, (agent, args, detached) => {
      const c = core.updateCard(agent, {
        ...args,
        known: args.known?.trim() === "无" ? "" : args.known,
        next: args.next?.trim() === "无" ? "" : args.next,
        waiting: args.waiting?.trim() === "无" ? "" : args.waiting,
        deadline: args.deadline?.trim() === "无" ? null : args.deadline,
      }, detached);
      return `${c.id} ${c.closed ? "已结束" : "已更新"}（现状卡 v${c.version}）。`;
    }),
    register("node", "列出已同步的手机。用 capabilities 查能力，用 result 和 commandId 查回执。pending 仅已排队，不重复下发。", {
      ...device, action: string("list、capabilities 或 result"), commandId: string("同步命令编号"),
    }, (agent,args) => edge(agent,"node",args)),
    register("observe", "通过手机查询实时状态、历史或限时采样。参数见 node 的 capabilities。当前打车、车票、航班、导航等行程读 phone.live_activities，手机暂时连不上时附带 last，即最近一次上报及其时间。", {
      ...device, action: required("read、history 或 sample"), entity: required("如 phone.battery"),
      options: object("采样 hz、duration 毫秒或历史 limit"),
    }, (agent,args) => edge(agent,"observe",args)),
    register("service", "调用已授权的手机服务。先确认用户意图及 node 能力，收到完成回执再确认。", {
      ...device, name: required("服务名，如 phone.vibrate"), params: object("服务参数"),
    }, (agent,args) => edge(agent,"service",{...args, action:"call"})),
    register("script", "管理手机本地 JS 程序。deploy 提供 code 或 files，导出 async function main(args)，按需声明 permissions。", {
      ...program, entry: string("入口文件名，默认 main.js"), code: string("单文件 ES 模块源码"), files: object("多文件源码表"),
    }, (agent,args) => edge(agent,"script",args)),
    register("watch", "空参数先查已有订阅。主机感知按来源声明的事件短名匹配。打扰条件写在 attention-rules 现状卡，所有 Watch 共用。手机自动化单独传 action、id、automation 与 permissions，过滤或去重手机通知前先读 pa guide '{\"name\":\"phone-rules\"}'。", {
      ...program, automation: object("手机本地规则 {trigger,condition?,actions,mode?,once?,expires?}，例如事件触发 agent.wake"),
      source: { oneOf: [{ type: "string" }, { type: "array", items: { type: "string" } }], description: "单个来源 ID 或来源 ID 列表，配合具体事件名，例如 desktop" },
      filter: { type: "object", additionalProperties: true, description: "要求 data 的一级字段全部满足，某个字段可列出多个备选值，如 {\"entity\":\"phone.notifications\",\"event\":[\"notification.posted\",\"notification.updated\"]}" },
      once: boolean("感知事件命中一次就取消，默认持续"),
      expires: string("感知订阅过期时间，ISO 时间或 +30m"),
      event: string("带 source 时填事件短名，如 mail 的 new、mobile-edge 的 report。无 source 才可用通配。"), topic: string("话题编号"), at: string("提醒时间，例如 +30m"),
      context:string("snapshot、recent 或 full"),target:string("main 直达或 fork 判断"),task:string("判断任务"),every:{type:"integer",description:"每隔几分钟"},idle:boolean("仅空闲"),edit:string("编辑 w-N"),paused:boolean("暂停或恢复"),
      note: string("提醒时说什么"), cancel: string("要取消的提醒编号"),
      cause: string("触发这次处理的收件箱消息编号"),
      commitmentId: string("需结合已登记的用户承诺判断时，填同一 cause 下的承诺卡 T-N，使用 target=fork。每项委托分别绑定。"),
    }, (agent, args, detached) => {
      if (args.node || args.action || args.automation || args.id || args.permissions || args.args || args.enabled !== undefined) {
        if (args.source || args.topic || args.commitmentId || args.event || args.at || args.cancel || args.expires || args.filter || args.once !== undefined)
          return "请分开管理主机订阅和手机自动化。手机规则的 once、expires 放在 automation 内。";
        return edge(agent,"watch",{...args, action:args.action ?? (args.automation ? "deploy" : "list")});
      }
      if (args.source && args.event) {
        const sense = ctx.get("paSense") as { capabilities?(id:string):{push:boolean;events?:string[]}|undefined } | undefined;
        for (const id of Array.isArray(args.source) ? args.source : [args.source]) {
          const caps = sense?.capabilities?.(id);
          if (!caps) continue;
          if (!caps.push) return `未订阅。${id} 只供查询，没有推送事件。`;
          if (caps.events && !caps.events.includes(args.event))
            return `未订阅。${id} 的 event 可选 ${caps.events.join("、")}。来源的事件名不同时分开订阅。`;
        }
      }
      const w = core.watch(agent, args, detached);
      if (w.watches) return w.watches.map(r => r.source||r.target||r.every||r.paused!==undefined ? JSON.stringify(r) : `${r.id} ${[r.event, r.topic, r.at, r.note].filter(Boolean).join(" ")}`).join("\n") || "没有订阅或提醒。";
      if (args.cancel) return w.cancelled ? `已取消 ${w.id}。` : "找不到这条提醒。";
      return `已记下 ${w.id}。`;
    }),
  ];
}

export function registerMessenger(ctx: Context, agent: Agent) {
  const original=ctx.tools.get("send_message");
  if(original)return agent.ctx.tools.register({...original,execute:(args,exec)=>original.execute(args,exec)});
}
export function registerDiscussion(ctx:Context,core:Core,identity:(agent:Agent)=>string|undefined){
  const output={schema:{type:"string" as const},render:(_:unknown,text:string)=>[{type:"text" as const,text}]};
  ctx.tools.register(defineTool({
    name:"discussion",description:"讨论 ls/create/read/edit/close/follow/unfollow/followers/invite/post/reply。心跳新帖默认内部项目，与当前项目同名则续写。shared=true 或 mentions 开共享帖。replyTo 指向 m-N，修改须给 version。跨分支可用 request(to)、inbox、answer(replyTo)。",
    parameters:{op:required("操作"),to:string("在线身份"),topic:string("T-N"),title:string("标题"),body:string("Markdown"),shared:boolean("心跳新帖对协作成员可见"),version:{type:"integer"},replyTo:string("m-N"),mentions:strings("参与者 ID"),after:{type:"integer"},limit:{type:"integer"},query:string("搜索")},
    output,async execute(a,{agent}){
      const id=agent&&identity(agent);
      if(!id)throw Error("未授权");
      const project = a.op === "create" && !a.shared && !a.mentions?.length && !a.to
        && !!agent && ctx.get("paFork")?.info(agent)?.role === "heartbeat";
      const current = project && agent && activeProject(agent);
      if (current && a.body?.trim() && a.title?.trim()) {
        const view = core.cardDetail(current);
        if (view?.exploration && view.discussion && !view.closed && view.goal.trim() === a.title.trim()) {
          const prior = view.history.at(-1);
          if (prior && (view.known === a.body || prior.body === a.body))
            return JSON.stringify({ topic: current, version: view.version, duplicate: true });
          return JSON.stringify(core.forum.execute(id, { op: "post", topic: current, body: a.body }));
        }
      }
      return JSON.stringify(core.forum.execute(id, a, false, project));
    }
  }),{when:({agent})=>!!identity(agent)});
}
