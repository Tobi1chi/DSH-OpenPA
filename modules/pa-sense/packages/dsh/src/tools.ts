import type { Context } from "@deepseek-ai/cordis";
import { defineTool, type ToolRunContext } from "@deepseek-ai/dsh-tools";
import type { SourceItem } from "@pa-sense/core";
import type { Gateway } from "./gateway.ts";

const string = { type: "string" } as const;
const required = { ...string, required: true } as const;
const output = { schema: string, render: (_: unknown, text: string) => [{ type: "text" as const, text }] };

function preview(item: SourceItem, width: number, query = "") {
  const { ref, at, kind, title, text, meta } = item;
  const smallMeta = !meta || JSON.stringify(meta).length <= 240;
  if (smallMeta && text.length <= width && (title?.length ?? 0) <= 120) return item;
  const hit = query ? text.toLowerCase().indexOf(query.toLowerCase()) : 0;
  const start = Math.max(0, Math.min(hit - 60, text.length - width));
  // Keep an exact contiguous quote. The original is still available at ref.
  return { ref, at, kind, text: text.slice(start, start + width), title: title?.slice(0, 120),
    meta: smallMeta ? meta : undefined, truncated: true };
}

async function external(ctx: Context, exec: ToolRunContext, value: object) {
  // Keep the canonical JSON frame used by both the CLI and native readers.
  // A policy annotation belongs outside the quoted item, never in its text.
  const policy = ctx.get("paPolicy" as never) as {
    inspect(text: string, meta: { source: string; contentType: string; sessionId?: string; signal: AbortSignal }): Promise<{ content: string }>;
  } | undefined;
  let json = JSON.stringify(value);
  if (policy) {
    const { content } = await policy.inspect(json, {
      source: "watch", contentType: "text/plain", sessionId: exec.agent?.session.id, signal: exec.signal,
    });
    const body = /^<external-content [^>]*>\n([\s\S]*)\n<\/external-content>$/.exec(content)?.[1] ?? content;
    const split = body.lastIndexOf("\n");
    try {
      const filtered = JSON.parse(body.slice(split + 1));
      json = JSON.stringify(split < 0 ? filtered : { ...filtered, notice: body.slice(0, split) });
    } catch {
      // Redaction can remove JSON delimiters. Never fall back to raw data.
      json = JSON.stringify({ notice: "感知结果已被策略过滤。" });
    }
  }
  return `<external-content source="pa-sense" trust="untrusted">\n${json.replaceAll("<", "\\u003c")}\n</external-content>`;
}

function instant(value?: string): string | undefined {
  if (value === undefined) return;
  const time = Date.parse(value);
  if (!Number.isFinite(time) || !/(?:Z|[+-]\d\d:\d\d)$/i.test(value)) {
    throw new Error("请用带时区的 ISO 时间，例如 2026-12-02T09:00:00+08:00。");
  }
  return new Date(time).toISOString();
}

export function registerTools(ctx: Context, gateway: Gateway) {
  const sourceList = defineTool({
    name: "source_list", description: "列出来源、当前观测、能力和可供 watch 订阅的 events。填写 since 可查该时刻以来的新事件数和最近条目。",
    parameters: { since: { ...string, description: "起点（含），带时区的 ISO 时间" } }, output,
    async execute({ since }, exec) {
      const sources = (await gateway.list(instant(since))).map(source =>
        "recent" in source ? { ...source, recent: source.recent?.map(item => preview(item, 120)) } : source);
      return external(ctx, exec, { sources });
    },
  });
  const sourceSearch = defineTool({
    name: "source_search", description: "按来源和时间范围查感知条目。空关键词列最近条目，truncated 标记节选，按 ref 读全文。",
    parameters: {
      source: { ...string, description: "来源 ID，如 mail 或 calendar；留空查全部" },
      query: { ...required, description: "搜索内容；空字符串列最近条目" },
      from: { ...string, description: "起点（含），带时区的 ISO 时间" },
      to: { ...string, description: "终点（不含），带时区的 ISO 时间" },
      limit: { type: "integer", description: "返回条数，默认 20，最多 50" },
    }, output,
    async execute({ source, query, from, to, limit = 20 }, exec) {
      const range = { from: instant(from), to: instant(to) };
      if (range.from && range.to && range.from > range.to) throw new Error("查询终点要晚于起点。");
      const result = await gateway.search(source, query, range, Math.min(50, Math.max(1, limit)));
      return external(ctx, exec, { ...result, items: result.items.map(item => preview(item, 320, query)) });
    },
  });
  const sourceRead = defineTool({
    name: "source_read", description: "按引用读取原文，第一条是指定 ref。",
    parameters: {
      ref: { ...required, description: "条目的全局引用，例如 mail:12 或 calendar:e3" },
      around: { type: "integer", description: "按需核对更正。可读同一邮件线程或手机通知的前后记录，手机状态限同一设备和实体。默认 0，最多各 5 项" },
    }, output,
    async execute({ ref, around = 0 }, exec) { return external(ctx, exec, await gateway.read(ref, Math.min(5, Math.max(0, around)))); },
  });
  for (const tool of [sourceList, sourceSearch, sourceRead]) {
    ctx.tools.register(Object.assign(tool, { effect: "read" as const, readOnly: true }));
  }
}
