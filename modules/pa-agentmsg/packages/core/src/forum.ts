import { channel } from "node:diagnostics_channel";
import { seq, type openStore } from "./store.ts";
import { refuse } from "./text.ts";
import type { Card, Message } from "./types.ts";

type Store = ReturnType<typeof openStore>;
export interface Discussion {
  op: string;
  topic?: string;
  title?: string;
  body?: string;
  version?: number;
  replyTo?: string;
  to?: string;
  mentions?: string[];
  after?: number;
  limit?: number;
  query?: string;
}
export function forum(
  store: Store,
  main: string,
  now: () => number,
  write: (m: Pick<Message, "from" | "type" | "body" | "topic" | "replyTo">) => Message,
  publish: (kind: string, m: Message, version: number) => void,
  changed: () => void,
  notify: (m: Message) => void,
) {
  const { run, all, get, tx } = store;
  for (const sql of [
    "CREATE TABLE IF NOT EXISTS follows(topic INTEGER,agent TEXT,start INTEGER,cursor INTEGER,PRIMARY KEY(topic,agent))",
    "CREATE TABLE IF NOT EXISTS revisions(seq INTEGER PRIMARY KEY REFERENCES messages(seq),kind TEXT,version INTEGER,mentions TEXT)",
    "CREATE TABLE IF NOT EXISTS discussion_members(agent TEXT PRIMARY KEY,active INTEGER)",
    "CREATE TABLE IF NOT EXISTS assignments(seq INTEGER PRIMARY KEY REFERENCES messages(seq),thread INTEGER,sender TEXT,recipient TEXT,deadline INTEGER,state TEXT,answer INTEGER)",
    "CREATE TABLE IF NOT EXISTS notices(seq INTEGER,agent TEXT,PRIMARY KEY(seq,agent))",
  ])
    run(sql);
  const members = new Set([main]);
  const trace = channel("pa.trace");
  function expire(recipient?: string) {
    for (const r of all<{ seq: number; sender: string; recipient: string }>(
      "SELECT * FROM assignments WHERE state IN ('pending','received') AND (deadline<=? OR recipient=?)",
      now(),
      recipient ?? null,
    )) {
      const state = r.recipient === recipient ? "unreachable" : "timeout";
      run("UPDATE assignments SET state=? WHERE seq=?", state, r.seq);
      notify(
        write({
          from: "system",
          topic: null,
          type: "system",
          body: "协作请求 m-" + r.seq + " " + state + "，请交接或重新委派。",
          replyTo: null,
        }),
      );
    }
  }
  function bind(id: string) {
    if (members.has(id)) refuse("duplicate", "身份冲突");
    members.add(id);
    run("INSERT OR REPLACE INTO discussion_members VALUES (?,1)", id);
    return () => {
      members.delete(id);
      if (!closed) {
        tx(() => {
          run("UPDATE discussion_members SET active=0 WHERE agent=?", id);
          expire(id);
        });
        changed();
      }
    };
  }
  function execute(agent: string, a: Discussion, peek = false, exploration = false): unknown {
    if (!members.has(agent)) refuse("forbidden", "未授权的协作身份");
    const result = tx(() => {
      const log = (action: string, fields: object) => trace.publish({ action, agent, ...fields });
      if (a.op === "inbox") {
        const messages = all(
          "SELECT 'm-'||seq id, 'T-'||thread topic, a.sender,a.recipient,state,deadline,body, (SELECT body FROM messages WHERE seq=a.answer) answer FROM assignments a JOIN messages USING(seq) WHERE a.sender=? OR a.recipient=? ORDER BY seq DESC LIMIT 50",
          agent,
          agent,
        );
        for (const row of messages as { id: string }[])
          run(
            "UPDATE assignments SET state='received' WHERE seq=? AND recipient=? AND state='pending'",
            seq(row.id),
            agent,
          );
        return messages;
      }
      if (a.op === "answer") {
        const r = get<{ seq: number; sender: string; thread: number }>(
          "SELECT * FROM assignments WHERE seq=? AND recipient=? AND state IN ('pending','received') AND deadline>?",
          seq(a.replyTo),
          agent,
          now(),
        );
        if (!r || !a.body?.trim()) refuse("assignment", "请求不存在或已结束");
        const m = write({
          from: agent,
          topic: null,
          type: "reply",
          body: a.body,
          replyTo: a.replyTo ?? null,
        });
        run("UPDATE assignments SET state='answered',answer=? WHERE seq=?", seq(m.id), r.seq);
        if (r.sender === main) notify(m);
        log("answer", { messageId: m.id, replyTo: a.replyTo });
        return { id: m.id };
      }
      if (a.op === "ls" || a.op === "list") {
        return {
          agent,
          pending: get<{ n: number }>(
            "SELECT count(*) n FROM assignments WHERE recipient=? AND state IN ('pending','received')",
            agent,
          )?.n,
          participants: [...members],
          topics: all(
            `SELECT 'T-'||t.seq topic, json_extract(card,'$.goal') title,
          json_extract(card,'$.version') version,json_extract(card,'$.closed') closed,f.cursor,
          CASE WHEN json_extract(card,'$.exploration')=1 THEN 'project' ELSE 'shared' END visibility,
          (SELECT count(*) FROM messages m JOIN revisions r ON r.seq=m.seq LEFT JOIN notices n ON n.seq=m.seq AND n.agent=?
           WHERE m.topic=t.seq AND m.sender<>? AND (m.seq>f.cursor OR n.seq IS NOT NULL)) unread
          FROM topics t LEFT JOIN follows f ON t.seq=f.topic AND f.agent=?
          WHERE t.key='forum' AND instr(card,?)>0
          AND (? OR json_extract(card,'$.exploration') IS NOT 1) ORDER BY t.seq DESC`,
            agent,
            agent,
            agent,
            a.query ?? "",
            +(agent === main && !peek),
          ),
        };
      }
      let id = seq(a.topic, "T");
      const at = now();
      if (a.op === "create") {
        if (!a.title?.trim()) refuse("title", "缺少标题");
        id = Number(
          run(
            "INSERT INTO topics(key,card,due,opener,opened,opened_goal,limited) VALUES('forum','{}',?,?,?,?,1)",
            Number.MAX_SAFE_INTEGER,
            agent,
            at,
            a.title,
          ).lastInsertRowid,
        );
      }
      let reply: string | null = null;
      const mentions = new Set(a.mentions ?? []);
      if (a.op === "reply") {
        const target = get<{ topic: number; sender: string }>(
          "SELECT topic,sender FROM messages JOIN revisions USING(seq) WHERE seq=?",
          seq(a.replyTo),
        );
        if (!target || (a.topic && id !== target.topic)) refuse("reply", "引用不在本话题");
        id = target.topic;
        reply = a.replyTo ?? null;
        if (target.sender !== agent) mentions.add(target.sender);
      }
      for (const who of a.mentions ?? []) if (!members.has(who)) refuse("member", "参与者不可达");
      const row = get<{ card: string; opener: string; opened: number }>(
        "SELECT card,opener,opened FROM topics WHERE seq=? AND key='forum'",
        id,
      );
      if (!row || !id) refuse("topic", "无法读取该讨论");
      const topic = "T-" + id;
      const c: Card =
        a.op === "create"
          ? {
              id: topic,
              goal: a.title ?? "",
              known: a.body ?? "",
              status: "讨论",
              owner: agent,
              ...(exploration ? { exploration: true as const } : {}),
              version: 1,
              closed: false,
              deadline: null,
              participants: [agent],
              waiting: "",
              next: "",
              updatedAt: new Date(at).toISOString(),
            }
          : JSON.parse(row.card);
      if (c.exploration && (agent !== main || peek || mentions.size || a.op === "request" || a.op === "invite"))
        refuse("private", "自主探索话题仅供主 PA 使用");
      if (a.op === "request") {
        if (c.closed || !a.to || !members.has(a.to) || a.to === agent || !a.body?.trim())
          refuse("assignment", "请指定在线参与者和任务");
        const m = write({ from: agent, topic: null, type: "request", body: a.body, replyTo: null });
        run(
          "INSERT INTO assignments VALUES(?,?,?,?,?,'pending',NULL)",
          seq(m.id),
          id,
          agent,
          a.to,
          now() + 1800000,
        );
        if (a.to === main) notify(m);
        log("request", { topicId: topic, messageId: m.id, links: [a.to] });
        return { id: m.id };
      }
      const follow = () => run("INSERT OR IGNORE INTO follows VALUES(?,?,?,?)", id, agent, at, 0);
      if (a.op === "followers") return all("SELECT agent FROM follows WHERE topic=?", id);
      if (a.op === "follow" || a.op === "unfollow") {
        if (a.op === "follow") follow();
        else run("DELETE FROM follows WHERE topic=? AND agent=?", id, agent);
        log(a.op, { topicId: topic });
        return { topic, op: a.op };
      }
      if (a.op === "read") {
        const cursor = get<{ cursor: number }>(
          "SELECT cursor FROM follows WHERE agent=? AND topic=?",
          agent,
          id,
        )?.cursor;
        const after = a.after ?? cursor ?? 0;
        const updates = all<{
          seq: number;
          payload: string;
          kind: string;
          version: number;
          mentions: string;
        }>(
          `SELECT seq,payload,kind,version,mentions FROM messages JOIN revisions USING(seq)
          WHERE topic=? AND seq>? ORDER BY seq LIMIT ?`,
          id,
          after,
          Math.max(1, Math.min(a.limit ?? 30, 100)),
        );
        const through = updates.at(-1)?.seq ?? after;
        if (!peek && updates.length) {
          if (cursor !== undefined && after <= cursor)
            run("UPDATE follows SET cursor=max(cursor,?) WHERE topic=? AND agent=?", through, id, agent);
          for (const u of updates) run("DELETE FROM notices WHERE seq=? AND agent=?", u.seq, agent);
        }
        log(peek ? "peek" : "read", { topicId: topic, from: after, through });
        return {
          topic,
          title: c.goal,
          body: c.known,
          creator: row.opener,
          created: row.opened,
          version: c.version,
          closed: c.closed,
          through,
          updates: updates.map((u) => ({
            ...JSON.parse(u.payload),
            kind: u.kind,
            version: u.version,
            mentions: JSON.parse(u.mentions),
          })),
        };
      }
      if (c.closed) refuse("closed", "讨论已关闭");
      if (a.op === "edit" || a.op === "close") {
        if (a.version !== c.version) refuse("version_conflict", "当前版本 v" + c.version);
        if (a.op === "edit") {
          c.known = a.body ?? c.known;
          c.goal = a.title ?? c.goal;
        } else {
          c.closed = true;
          c.closedAt = new Date(at).toISOString();
          c.status = "已关闭";
        }
        c.version++;
      } else if (a.op === "create") follow();
      else if (!["post", "reply", "invite"].includes(a.op) || !a.body?.trim())
        refuse("operation", "需要有效操作和正文");
      c.updatedAt = new Date(at).toISOString();
      if (!c.participants.includes(agent)) c.participants.push(agent);
      run("UPDATE topics SET card=? WHERE seq=?", JSON.stringify(c), id);
      const kind =
        ({ create: "topic.created", edit: "topic.updated", close: "topic.closed" } as Record<string, string>)[
          a.op
        ] ?? "message.created";
      const m = write({
        from: agent,
        topic,
        type: "inform",
        body: kind === "message.created" ? (a.body ?? "") : c.goal + "\n" + c.known,
        replyTo: reply,
      });
      run("INSERT INTO revisions VALUES(?,?,?,?)", seq(m.id), kind, c.version, JSON.stringify([...mentions]));
      for (const who of mentions)
        if (who !== agent) run("INSERT OR IGNORE INTO notices VALUES(?,?)", seq(m.id), who);
      if (!c.exploration || c.closed) publish(kind, m, c.version);
      log(kind, { topicId: topic, messageId: m.id, replyTo: reply, topicVersion: c.version });
      return { topic, version: c.version, id: m.id };
    });
    if (!peek) changed();
    return result;
  }
  let closed = false;
  return {
    bind,
    execute,
    // Only the host can request this index. Dream still cannot peek at,
    // archive or mark a private discussion read.
    projects: () => all<{ topic: string; title: string }>(
      `SELECT 'T-'||seq topic, json_extract(card,'$.goal') title FROM topics
       WHERE key='forum' AND json_extract(card,'$.exploration')=1 AND json_extract(card,'$.closed')=0
       ORDER BY json_extract(card,'$.updatedAt') DESC, seq DESC LIMIT 6`,
    ),
    explore: (title: string, body: string) => execute(main, { op: "create", title, body }, false, true),
    expire,
    stop() {
      closed = true;
    },
  };
}
