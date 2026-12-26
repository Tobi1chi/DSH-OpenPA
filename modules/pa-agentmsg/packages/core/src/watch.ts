import { randomUUID } from "node:crypto";
import { channel } from "node:diagnostics_channel";
import { seq, type openStore } from "./store.ts";
import type { Message, WatchArgs, Card, Surfacing } from "./types.ts";
import { refuse } from "./text.ts";
import { idleClock } from "./idle.ts";

type Store = ReturnType<typeof openStore>;
export type Run = {
  id: string;
  rule: number;
  attempt: number;
  task: string;
  context: "full" | "recent" | "snapshot";
  messages: (Message & { receivedAt: number })[];
  assignment?: { channel: string; ownerMessage: string; card: Pick<Card,"id"|"version"|"goal"|"known"|"status"|"next"|"waiting"|"reviewAt"|"deadline"|"updatedAt"> };
};
export interface Verdict {
  action: "ignore" | "context" | "later" | "notify" | "retry" | "failed";
  reason: string;
  title?: string;
  topics?: string[];
  refs?: string[];
}
const trace = channel("pa.trace");
// Phones rewrite one notification many times a minute. Judge a burst together.
const noticeWindow = 30_000;
const noticeMemory = 7 * 86_400_000;
export interface Notice { key: string; digest: string; updated: boolean }

// Identifier boundaries matter in mixed Chinese/ASCII questions (V2 vs V24).
function mentions(question: string, term: string) {
  const key = term.toLowerCase();
  for (let i = question.indexOf(key); i >= 0; i = question.indexOf(key, i + 1)) {
    if (/^\w/.test(key) && /\w/.test(question[i - 1] ?? "")) continue;
    if (/\w$/.test(key) && /\w/.test(question[i + key.length] ?? "")) continue;
    return true;
  }
  return false;
}

export function scheduler(
  store: Store,
  main: string,
  now: () => number,
  enqueue: (m: Message, a: string, w: boolean) => void,
  insert: (m: Pick<Message, "from" | "type" | "body" | "topic" | "refs" | "surfacingCause" | "fields">) => Message,
  quota: () => boolean,
  changed: () => void,
) {
  const { all, get, run, tx } = store;
  for (const sql of [
    "CREATE TABLE IF NOT EXISTS strategies(rule INTEGER PRIMARY KEY,settings TEXT,paused INTEGER DEFAULT 0)",
    "CREATE TABLE IF NOT EXISTS watch_owners(rule INTEGER PRIMARY KEY REFERENCES strategies(rule) ON DELETE CASCADE,channel TEXT,ownerMessage TEXT NOT NULL)",
    "CREATE TABLE IF NOT EXISTS checks(rule INTEGER,seq INTEGER,state TEXT,due INTEGER,attempt INTEGER DEFAULT 0,run TEXT,PRIMARY KEY(rule,seq))",
    "CREATE INDEX IF NOT EXISTS checks_state ON checks(state,due)",
    "CREATE INDEX IF NOT EXISTS checks_message ON checks(seq,state)",
    "CREATE TABLE IF NOT EXISTS candidates(item TEXT PRIMARY KEY,payload TEXT,at INTEGER,receipt TEXT)",
    "CREATE TABLE IF NOT EXISTS briefs(day TEXT PRIMARY KEY,body TEXT,items TEXT,created INTEGER)",
    "CREATE TABLE IF NOT EXISTS morning(seq INTEGER PRIMARY KEY,items TEXT,delivery TEXT,status TEXT)",
    "CREATE TABLE IF NOT EXISTS handovers(seq INTEGER PRIMARY KEY REFERENCES messages(seq) ON DELETE CASCADE,original TEXT)",
    "CREATE TABLE IF NOT EXISTS notices_sent(ref TEXT PRIMARY KEY,at INTEGER)",
    "CREATE TABLE IF NOT EXISTS notice_seen(rule INTEGER,key TEXT,digest TEXT,seq INTEGER,at INTEGER,PRIMARY KEY(rule,key))",
  ])
    run(sql);
  if (!get("SELECT 1 FROM pragma_table_info('checks') WHERE name='cues'")) run("ALTER TABLE checks ADD COLUMN cues TEXT");
  if (!get("SELECT 1 FROM pragma_table_info('checks') WHERE name='context_result'"))
    run("ALTER TABLE checks ADD COLUMN context_result TEXT");
  run("CREATE INDEX IF NOT EXISTS checks_context ON checks(due,seq) WHERE context_result IS NOT NULL");
  // A completed check must keep its identity when the rule is later removed.
  if (!get("SELECT 1 FROM pragma_table_info('checks') WHERE name='commitment'")) {
    run("ALTER TABLE checks ADD COLUMN commitment TEXT");
    run("UPDATE checks SET commitment=(SELECT json_extract(settings,'$.commitmentId') FROM strategies s WHERE s.rule=checks.rule)");
  }
  run("UPDATE checks SET state='pending' WHERE state='running'");
  function strategy(rule: number) {
    const r = get<{ settings: string; paused: number }>("SELECT * FROM strategies WHERE rule=?", rule);
    return r ? { ...(JSON.parse(r.settings) as WatchArgs), paused: !!r.paused } : undefined;
  }
  const idle = idleClock(store, now, () => strategy(-1));
  function delegated(rule: number) {
    return !!get("SELECT 1 FROM strategies WHERE rule=? AND json_extract(settings,'$.delegated')=1", rule);
  }
  // A single owner request can cover several unrelated commitments. Bind the
  // selected card by ID and cause, never by text or the last remaining card.
  function commitment(key: string) {
    const row = get<{card:string}>(`SELECT card FROM topics
      WHERE seq=? AND json_extract(card,'$.owner')=? AND json_extract(card,'$.commitment')=1
        AND json_extract(card,'$.closed')=0
        AND json_extract(card,'$.exploration') IS NOT 1 AND key IS NOT 'forum'`,
      seq(key,"T"), main);
    return row && JSON.parse(row.card) as Card;
  }
  function assignment(rule: number, watch?: WatchArgs): Run["assignment"] {
    if (!watch?.commitmentId) return;
    const owner = get<{channel:string;ownerMessage:string}>("SELECT channel,ownerMessage FROM watch_owners WHERE rule=?",rule);
    const card = commitment(watch.commitmentId);
    if (!owner || !card) return;
    const { id,version,goal,known,status,next,waiting,reviewAt,deadline,updatedAt } = card;
    return { ...owner, card:{ id,version,goal,known,status,next,waiting,reviewAt,deadline,updatedAt } };
  }
  function revoke(field: "ownerMessage" | "commitmentId", id: string) {
    const lookup = field === "ownerMessage" ? "SELECT rule FROM watch_owners WHERE ownerMessage=?"
      : "SELECT rule FROM strategies WHERE json_extract(settings,'$.commitmentId')=?";
    for (const {rule} of all<{rule:number}>(lookup,id)) {
      invalidate(rule);
      run("DELETE FROM watches WHERE seq=? AND agent=?",rule,main);
    }
  }
  // Only an explicit short synopsis is shareable. Old candidates and retries
  // can have raw source data in their display titles.
  function pending(since: number, limit: number) {
    return all<{ at:number; title:string; refs:string; observedAt:number }>(
      `SELECT at,json_extract(payload,'$.title') title,json_extract(payload,'$.refs') refs,
        json_extract(payload,'$.observedAt') observedAt FROM candidates
        WHERE receipt IS NULL AND at>=? AND json_type(payload,'$.observedAt')='integer'
        AND NOT EXISTS (SELECT 1 FROM morning m, json_each(m.items) i WHERE m.status='uncertain' AND i.value=candidates.item)
        ORDER BY at DESC,rowid DESC LIMIT ?`, since, limit).map(item=>({...item,refs:JSON.parse(item.refs) as string[]}));
  }
  function matchingCalendar(messages: Message[], entries: {ref:string;title:string;at:string}[]) {
    return messages.flatMap(m=>{
      if (!m.from.startsWith("pa-sense:")) return [];
      const text=(m.evidenceText ?? m.eventSummary ?? "").toLowerCase();
      return entries.filter(e=>e.title.trim().length>=2 && mentions(text,e.title))
        .map(e=>({ ...e, event:m.id }));
    });
  }
  function attentionBoundary() {
    const changed = get<{at:string}>(`SELECT json_extract(card,'$.updatedAt') at FROM topics
      WHERE key='attention-rules' ORDER BY seq DESC LIMIT 1`);
    return changed ? Date.parse(changed.at) : -1;
  }
  // A quiet lead becomes available at verdict time, even if a user turn
  // started while the check was still running. Never revive an ignored item.
  function quietSources(after: number, through: number, question?: string) {
    const text = question?.toLowerCase();
    const matched = new Set<number>();
    const itemKey = "'m-'||m.seq||coalesce('@'||c.commitment,'')";
    return all<{seq:number; source:string; observedAt:number; refs:string; term:string; revised:number|null; evidence:string}>(
      `SELECT c.seq, substr(m.sender,10) source, json_extract(m.payload,'$.createdAt') observedAt,
        json_extract(m.payload,'$.refs') refs, cue.value term, json_extract(m.payload,'$.revised') revised,
        coalesce(json_extract(m.payload,'$.evidenceText'),json_extract(m.payload,'$.eventSummary'),'') evidence
        FROM checks c JOIN messages m USING(seq), json_each(c.cues) cue
        WHERE c.state IN ('context','later') AND c.due>? AND c.due<=? AND m.created>?
        AND (? IS NULL OR instr(lower(?),lower(cue.value))>0)
        AND m.sender GLOB 'pa-sense:*' AND json_array_length(m.payload,'$.refs')>0
        AND NOT EXISTS (SELECT 1 FROM checks n WHERE n.seq=m.seq AND n.state='notify')
        AND NOT EXISTS (SELECT 1 FROM inbox i WHERE i.seq=m.seq AND i.agent=?)
        AND NOT EXISTS (SELECT 1 FROM candidates a WHERE a.item=${itemKey} AND a.receipt IS NOT NULL)
        AND NOT EXISTS (SELECT 1 FROM morning b, json_each(b.items) i WHERE b.status='uncertain' AND i.value=${itemKey})
        ORDER BY c.due DESC,c.seq DESC,length(cue.value) DESC`, after, through, attentionBoundary(), question ?? null, question ?? null, main)
      .filter(row => {
        if (!mentions(row.evidence.toLowerCase(),row.term)) return false;
        if (text === undefined) return true;
        if (matched.has(row.seq) || !mentions(text, row.term)) return false;
        matched.add(row.seq);
        return true;
      })
      .map(({evidence:_,...row})=>({...row,refs:JSON.parse(row.refs) as string[]}));
  }
  // On demand, join evidence by the literal topic both sources name. Return
  // pointers only. A prior alert can anchor a later update after delivery.
  function relatedSources(through: number, recent: Surfacing[], visible:(ref:string,at:number)=>boolean) {
    const after = Math.max(through-86400000,attentionBoundary());
    type Pointer = { ref:string; seq?:number };
    const groups = new Map<string, {term:string; sources:Map<string,Pointer>}>();
    for (const row of quietSources(after, through)) {
      const key = row.term.toLowerCase();
      const ref = row.refs.find(s=>s.startsWith(`${row.source}:`));
      if (!ref || row.observedAt<=after || row.observedAt>through || !visible(ref,row.observedAt)) continue;
      const group = groups.get(key) ?? {term:row.term,sources:new Map<string,Pointer>()};
      if (!group.sources.has(row.source)) group.sources.set(row.source,{ref,seq:row.seq});
      groups.set(key,group);
    }
    for (const item of recent) {
      if (!item.confirmed || !item.watchTitle || !item.observedAt || item.observedAt<=after ||
          item.observedAt>through || item.at<=after || item.at>through) continue;
      // A cancelled rule's past delivery remains history but no longer
      // authorizes using its source as the anchor for a fresh update.
      const origin = get<{sender:string; refs:string; evidence:string}>(`SELECT m.sender,
        json_extract(m.payload,'$.refs') refs,
        coalesce(json_extract(m.payload,'$.evidenceText'),json_extract(m.payload,'$.eventSummary'),'') evidence
        FROM checks c JOIN messages m USING(seq) LEFT JOIN strategies s USING(rule)
        JOIN messages callback ON callback.seq=? AND callback.sender='system'
          AND json_extract(callback.payload,'$.refs[0]')='m-'||c.seq
          AND json_extract(callback.payload,'$.fields.watchRule')=CAST(c.rule AS TEXT)
        WHERE c.seq=? AND c.state='notify' AND (c.rule=0 OR s.rule IS NOT NULL)
          AND coalesce(s.paused,0)=0`,seq(item.causeMessageId),seq(item.refs[0]));
      if (!origin?.sender.startsWith("pa-sense:")) continue;
      const source=origin.sender.slice(9);
      const ref = (JSON.parse(origin.refs) as string[]).find(r=>r.startsWith(`${source}:`) && item.refs.includes(r));
      if (!ref || !visible(ref,item.observedAt)) continue;
      for (const {term,sources} of groups.values()) {
        if (!mentions(origin.evidence.toLowerCase(),term) || !mentions(item.text.toLowerCase(),term)) continue;
        if (!sources.has(source)) sources.set(source,{ref});
      }
    }
    return [...groups.values()].filter(g=>g.sources.size>1).slice(0,4).map(g=>({term:g.term, items:[...g.sources.values()]}));
  }
  function acknowledgeSources(shown: Set<number>) {
    for (const key of shown) run("UPDATE checks SET cues=NULL WHERE seq=? AND cues IS NOT NULL",key);
  }
  // An update that repeats what this rule was already given adds nothing.
  // Content whose check was withdrawn or never succeeded still counts as new.
  function repeated(rule: number, key: number | null, notice: Notice) {
    const old = get<{ digest: string; seq: number }>("SELECT digest,seq FROM notice_seen WHERE rule=? AND key=?", rule, notice.key);
    if (notice.updated && old?.digest === notice.digest &&
        get("SELECT 1 FROM checks WHERE rule=? AND seq=? AND state NOT IN ('failed','cancelled')", rule, old.seq)) return true;
    run("INSERT OR REPLACE INTO notice_seen VALUES(?,?,?,?,?)", rule, notice.key, notice.digest, key, now());
    return false;
  }
  function queue(rule: number, m: Message, notice?: Notice) {
    const s = strategy(rule);
    if (s?.paused) return;
    if (notice && repeated(rule, seq(m.id), notice)) {
      trace.publish({ action: "watch.repeat", watchId: "w-" + rule, messageId: m.id });
      return;
    }
    // The first notice opens the window. Later ones join without extending it.
    const open = notice && get<{ due: number | null }>(
      "SELECT min(due) due FROM checks WHERE rule=? AND state='pending' AND attempt=0 AND due>?", rule, now());
    run(
      "INSERT OR IGNORE INTO checks(rule,seq,state,due,commitment) VALUES(?,?,'pending',?,?)",
      rule,
      seq(m.id),
      notice ? Math.min(open?.due ?? Infinity, now() + noticeWindow) : now() + 300,
      s?.commitmentId ?? null,
    );
    trace.publish({ action: "watch.match", watchId: "w-" + rule, messageId: m.id, topicId: m.topic });
  }
  function invalidate(rule: number) {
    run("UPDATE checks SET context_result=NULL WHERE rule=? AND context_result IS NOT NULL", rule);
    run("UPDATE checks SET cues=NULL WHERE rule=? AND cues IS NOT NULL",rule);
    run("UPDATE checks SET state='cancelled' WHERE rule=? AND state IN ('pending','running','paused')", rule);
    // A completed check can still be waiting for the main agent or a digest.
    // Only withdraw unclaimed output belonging to this rule.
    const withdrawn = all<{seq:number}>(`UPDATE inbox SET state='done' WHERE agent=? AND state IN ('pending','parked','dead')
      AND EXISTS (SELECT 1 FROM messages m WHERE m.seq=inbox.seq AND m.sender='system'
        AND json_extract(m.payload,'$.fields.watchRule')=?) RETURNING seq`,main,String(rule));
    for (const {seq} of withdrawn)
      run(`UPDATE checks SET state='cancelled' WHERE rule=? AND state='notify' AND seq=(
        SELECT substr(json_extract(payload,'$.refs[0]'),3) FROM messages WHERE seq=?)`,rule,seq);
    const removed = all<{item:string}>(
      "DELETE FROM candidates WHERE receipt IS NULL AND json_extract(payload,'$.watchRule')=? RETURNING item",rule);
    for (const {item} of removed)
      run("UPDATE checks SET state='cancelled' WHERE rule=? AND seq=? AND state='later'",rule,seq(item.split("@")[0]));
    run("DELETE FROM notice_seen WHERE rule=?", rule);
    run("DELETE FROM strategies WHERE rule=?", rule);
  }
  // Give the scoped check first refusal for this event only. A retry must
  // not hold up the ordinary rule, nor a different event in the same batch.
  const ready = `c.state='pending' AND c.due<=? AND (c.commitment IS NOT NULL OR NOT EXISTS (
    SELECT 1 FROM checks peer WHERE peer.seq=c.seq AND peer.commitment IS NOT NULL
      AND (peer.state='running' OR (peer.state='pending' AND peer.attempt=0))))`;
  let resumeAt = 0;
  function claim() {
    if (now() < resumeAt) return;
    return tx(() => {
      const first = get<{ rule: number }>(
        `SELECT c.rule FROM checks c WHERE ${ready}
       AND NOT EXISTS(SELECT 1 FROM checks b WHERE b.rule=c.rule AND b.state='running') ORDER BY c.due,c.rule LIMIT 1`,
        now(),
      );
      if (!first) return;
      const rule = first.rule;
      const rows = all<{ seq: number; payload: string; attempt: number; created:number }>(
        `SELECT seq,payload,attempt,created FROM checks c JOIN messages USING(seq)
        WHERE c.rule=? AND ${ready} ORDER BY seq LIMIT 16`,
        rule,
        now(),
      );
      if (!rows.length) return;
      const id = randomUUID();
      for (const r of rows)
        run(
          "UPDATE checks SET state='running',run=?,attempt=attempt+1 WHERE rule=? AND seq=?",
          id,
          rule,
          r.seq,
        );
      const messages = rows.map((r) => ({ ...JSON.parse(r.payload) as Message, receivedAt:r.created }));
      trace.publish({
        action: "watch.claim",
        watchId: "w-" + rule,
        runId: id,
        links: messages.map((m) => m.id),
      });
      const watch = strategy(rule);
      const assigned = assignment(rule,watch);
      if (watch?.commitmentId && !assigned) {
        invalidate(rule);
        run("DELETE FROM watches WHERE seq=? AND agent=?",rule,main);
        return;
      }
      const context = watch?.context;
      return {
        id,
        rule,
        attempt: rows[0].attempt + 1,
        messages,
        assignment: assigned,
        context: (context === "snapshot" || context === "recent" ? context : "full") as Run["context"],
        task: watch?.task ?? "判断有无需要主 PA 现在复核的消息。由主 PA 决定是否联系用户。",
      };
    });
  }
  // Reuse the durable check row until the target Session confirms delivery.
  function hasContext() { return !!get("SELECT 1 FROM checks WHERE context_result IS NOT NULL LIMIT 1"); }
  function contexts() {
    return all<{rule:number; seq:number; payload:string; context_result:string; commitment:string|null}>(`
      SELECT c.rule,c.seq,m.payload,c.context_result,c.commitment FROM checks c JOIN messages m USING(seq)
      WHERE c.context_result IS NOT NULL ORDER BY c.due,c.seq`).map(row => ({
        rule:row.rule, seq:row.seq, message:JSON.parse(row.payload) as Message, reason:row.context_result,
        card:row.commitment, owner:assignment(row.rule,strategy(row.rule)),
      }));
  }
  function contextCurrent(rule:number, key:number) {
    return !!get("SELECT 1 FROM checks WHERE rule=? AND seq=? AND context_result IS NOT NULL",rule,key)
      && !strategy(rule)?.paused;
  }
  function contextDone(rule:number, key:number) {
    run("UPDATE checks SET context_result=NULL WHERE rule=? AND seq=?",rule,key);
  }
  // The account has no quota left. Nothing was judged, so keep the attempt
  // count, tell nobody, and hold every rule until the next probe.
  function defer(job: Run, ms: number) {
    resumeAt = now() + ms;
    run("UPDATE checks SET state='pending',run=NULL,due=?,attempt=attempt-1 WHERE run=? AND state='running'", resumeAt, job.id);
    trace.publish({ action: "watch.defer", watchId: "w-" + job.rule, runId: job.id });
  }
  function finish(job: Run, results: Verdict[]) {
    tx(() => {
      const current = assignment(job.rule,strategy(job.rule))?.card;
      if (current?.id !== job.assignment?.card.id || current?.version !== job.assignment?.card.version) {
        run("UPDATE checks SET state='pending',run=NULL,due=?,attempt=attempt-1 WHERE run=? AND state='running'",now(),job.id);
        return;
      }
      for (const [i, m] of job.messages.entries()) {
        const key = seq(m.id);
        const row = get<{ attempt: number }>(
          "SELECT attempt FROM checks WHERE run=? AND seq=? AND state='running'",
          job.id,
          key,
        );
        if (!row) continue;
        const v = results[i];
        const synopsis = m.from.startsWith("pa-sense:") && typeof v?.title === "string"
          ? v.title.trim().slice(0,120) || undefined : undefined;
        const cardId = job.assignment?.card.id;
        const itemId = cardId ? `${m.id}@${cardId}` : m.id;
        const refs = [...new Set([m.id, ...m.refs, ...(m.topic ? [m.topic] : []), ...(cardId ? [cardId] : [])])];
        let state: string =
          v &&
          typeof v.reason === "string" &&
          v.reason.trim() &&
          (v.refs === undefined || (Array.isArray(v.refs) && v.refs.every((r) => refs.includes(r)))) &&
          ["ignore", "context", "later", "notify", "retry"].includes(v.action)
            ? v.action
            : "failed";
        // One direct delivery covers the event. A card-specific decision
        // supersedes an ordinary copy, but never a different commitment.
        if (state === "notify" || state === "later" || state === "context") {
          const direct = get("SELECT 1 FROM inbox WHERE seq=? AND agent=?",key,main);
          const covered = get(`SELECT 1 FROM checks p WHERE p.seq=? AND (
            (p.state='notify' AND (? IS NULL OR p.commitment IS NULL))
            OR (p.state='later' AND ? IS NULL AND (?='later' OR p.commitment IS NOT NULL)))`,
            key,cardId ?? null,cardId ?? null,state);
          if (direct || covered || (state === "context" && get("SELECT 1 FROM checks WHERE seq=? AND state='context' AND commitment IS ?",key,cardId ?? null))) state = "duplicate";
          else if (cardId && state !== "context") run("DELETE FROM candidates WHERE item=? AND receipt IS NULL",m.id);
        }
        if (state === "notify") {
          // A separate delegated reminder can concern the same topic or evidence.
          const identities = delegated(job.rule) ? [itemId] : refs;
          if (
            identities.some((r) =>
              get("SELECT 1 FROM notices_sent WHERE ref=? AND at>?", r, now() - 86400000),
            )
          )
            state = "duplicate";
          else if (!delegated(job.rule) && !quota()) state = "later";
          else {
            for (const ref of identities) run("INSERT OR REPLACE INTO notices_sent VALUES(?,?)", ref, now());
            const n = insert({
              from: "system",
              type: "system",
              topic: cardId ?? m.topic,
              body: "【Watch 建议 · 待复核】" + v.reason.slice(0, 500) + " " + refs.join(" "),
              refs,
              fields:{watchRule:String(job.rule), ...(synopsis && m.refs.length ? {watchTitle:synopsis, observedAt:String(m.createdAt)} : {})},
              surfacingCause: delegated(job.rule) ? "reminder" : "notify",
            });
            trace.publish({ action: "watch.callback", runId: job.id, messageId: n.id, links: [m.id] });
            enqueue(n, main, true);
          }
        }
        const retry = state === "retry" || state === "failed";
        if (retry && row.attempt < 4) state = "pending";
        else if (retry || state === "later") {
          const title = retry ? undefined : synopsis;
          run(
            "INSERT OR IGNORE INTO candidates VALUES(?,?,?,NULL)",
            itemId,
            JSON.stringify({ id:itemId, watchRule:job.rule, title: title ?? m.eventSummary ?? m.body, source: m.from, refs,
              ...(title && m.refs.length ? {observedAt:m.createdAt} : {}) }),
            now(),
          );
          if (retry && job.rule)
            enqueue(
              insert({
                from: "system",
                type: "system",
                topic: cardId ?? m.topic,
                fields: {watchRule:String(job.rule)},
                body: "关注检查失败，请人工复核 " + m.id,
                refs,
              }),
              main,
              true,
            );
        }
        // A cue must be present in both the incoming record and a later user
        // utterance. Never offer an invented name or the underlying body.
        const cues = (state === "context" || state === "later") && m.from.startsWith("pa-sense:") &&
          m.refs.length && Array.isArray(v?.topics)
          ? v.topics.filter(t=>typeof t === "string" && t.trim().length >= 2 && t.length <= 40 && mentions((m.evidenceText ?? m.eventSummary ?? "").toLowerCase(),t)).slice(0,3)
          : [];
        run(
          "UPDATE checks SET state=?,due=?,cues=?,context_result=? WHERE run=? AND seq=?",
          state,
          state === "pending" ? now() + 30000 * row.attempt : now(),
          cues.length ? JSON.stringify(cues) : null,
          state === "context" ? v.reason.trim() : null,
          job.id,
          key,
        );
        if (
          job.rule &&
          !get("SELECT 1 FROM checks WHERE rule=? AND state IN ('pending','running','paused')", job.rule)
        )
          run(
            "DELETE FROM watches WHERE seq=? AND event IS NULL AND due IS NULL AND topic IS NULL",
            job.rule,
          );
        trace.publish({
          action: "watch.finish",
          runId: job.id,
          messageId: m.id,
          status: state,
          attempt: row.attempt,
        });
      }
    });
    changed();
  }
  function migrate() {
    tx(() => {
      for (const row of all<{ seq: number; card: string; key: string }>(
        "SELECT seq,card,key FROM topics WHERE key IS NOT 'forum'",
      )) {
        const c: Card = JSON.parse(row.card);
        if (c.owner !== "info" && !c.participants.includes("info")) continue;
        if (c.owner === "info") c.owner = main;
        c.participants = [...new Set(c.participants.map((p) => (p === "info" ? main : p)))];
        run("UPDATE topics SET card=? WHERE seq=?", JSON.stringify(c), row.seq);
        if (row.key === "待看" && !c.closed && c.known && c.known !== "无") {
          run(
            "INSERT OR IGNORE INTO candidates VALUES(?,?,?,NULL)",
            c.id,
            JSON.stringify({ id: c.id, title: c.known, source: "legacy", refs: [c.id] }),
            now(),
          );
        }
      }
      run("UPDATE watches SET agent=? WHERE agent='info'", main);
      run("UPDATE deliveries SET sender=? WHERE sender='info'", main);
      for (const row of all<{ seq: number; payload: string; state: string }>(
        "SELECT seq,payload,state FROM inbox JOIN messages USING(seq) WHERE agent='info' AND state NOT IN ('done','dead')",
      )) {
        const m: Message = JSON.parse(row.payload);
        if (row.state === "digest")
          run(
            "INSERT OR IGNORE INTO candidates VALUES(?,?,?,NULL)",
            m.id,
            JSON.stringify({ id: m.id, title: m.body, source: m.from, refs: m.refs }),
            now(),
          );
        else if (m.attentionItem && !m.asked && m.type === "event") queue(0, m);
        else enqueue(m, main, true);
        run("UPDATE inbox SET state='done' WHERE seq=? AND agent='info'", row.seq);
      }
      run(`INSERT OR IGNORE INTO handovers SELECT seq,payload FROM messages JOIN requests USING(seq)
        WHERE (recipient='info' OR sender='info') AND state IN ('open','accepted')`);
      for (const r of all<{ payload: string }>(`SELECT payload FROM messages JOIN requests USING(seq)
        WHERE recipient='info' AND state IN ('open','accepted')`)) {
        enqueue(JSON.parse(r.payload), main, true);
      }
      run(
        `UPDATE messages SET sender=?,payload=json_set(payload,'$.from',?) WHERE sender='info' AND seq IN (SELECT seq FROM handovers)`,
        main,
        main,
      );
      run(
        `UPDATE messages SET recipient=?,payload=json_set(payload,'$.to',?) WHERE recipient='info' AND seq IN
        (SELECT seq FROM requests WHERE state IN ('open','accepted'))`,
        main,
        main,
      );
    });
  }
  function configure(rule: number, a: WatchArgs, scopeChanged = false) {
    if (rule > 0 && !get("SELECT 1 FROM watches WHERE agent=? AND seq=?", main, rule))
      refuse("unknown", "订阅不存在");
    if (a.target && a.target !== "main" && a.target !== "fork") refuse("invalid", "未知目标");
    if (a.every !== undefined && (!Number.isSafeInteger(a.every) || a.every < 1))
      refuse("invalid", "every 为正整数分钟");
    const old = strategy(rule);
    if (scopeChanged || a.paused === true || a.edit && (a.task !== undefined || a.target !== undefined || a.commitmentId !== undefined))
      run("UPDATE checks SET cues=NULL,context_result=NULL WHERE rule=? AND (cues IS NOT NULL OR context_result IS NOT NULL)",rule);
    if (scopeChanged || a.edit && a.task !== undefined) run("DELETE FROM notice_seen WHERE rule=?", rule);
    if (rule === -1) {
      if (a.target === "main" || a.idle === false) refuse("invalid", "自主心跳只在空闲时派生分支");
      idle.edit(a, a.every ?? old?.every ?? 30);
    }
    if (rule === 0 && a.target && a.target !== "fork") refuse("invalid", "默认关注需先判断");
    const granted = rule > 0 && !!a.cause && !!get(
      `SELECT 1 FROM owner_inbox WHERE state='taken' AND seq=?
        AND NOT EXISTS(SELECT 1 FROM inputs WHERE kind='watch.revoked' AND id=owner_inbox.id)`, seq(a.cause),
    );
    if (a.commitmentId !== undefined && (!granted || commitment(a.commitmentId)?.cause !== a.cause || (a.target ?? old?.target) !== "fork" ||
        (a.topic ?? old?.topic ?? a.commitmentId) !== a.commitmentId))
      refuse("commitment", "需用 target=fork、当前交办的 cause 及对应该消息的开放承诺卡 commitmentId。");
    const prior = !scopeChanged && delegated(rule) && a.task === undefined && a.target === undefined &&
      a.every === undefined && a.note === undefined && a.context === undefined && a.cause === undefined && a.commitmentId === undefined;
    if (old?.commitmentId && !prior && a.commitmentId !== old.commitmentId)
      refuse("commitment","修改专用订阅需再次提供原承诺卡编号和本次委托的 cause。另一件事请单独订阅。");
    if (a.edit && a.every) run("UPDATE watches SET due=? WHERE seq=?", now() + 60000 * a.every, rule);
    if (a.edit && a.note !== undefined) run("UPDATE watches SET note=? WHERE seq=?", a.note, rule);
    if (old || a.edit)
      run("UPDATE checks SET state='pending',run=NULL WHERE rule=? AND state='running'", rule);
    run(
      "INSERT INTO strategies VALUES(?,?,?) ON CONFLICT(rule) DO UPDATE SET settings=excluded.settings,paused=excluded.paused",
      rule,
      JSON.stringify({ ...old, ...a, ...(rule === -1 ? { at: undefined } : {}),
        commitmentId: granted ? a.commitmentId : prior ? old?.commitmentId : undefined,
        cause: granted ? a.cause : prior ? old?.cause : undefined, delegated: granted || prior }),
      +(a.paused ?? old?.paused ?? false),
    );
    // Retain only a pointer across owner inbox cleanup. A card's latest
    // evidence can change without changing the original delegation.
    if (a.edit && a.commitmentId) run("UPDATE checks SET commitment=? WHERE rule=? AND state IN ('pending','paused')",a.commitmentId,rule);
    if (!prior) run("DELETE FROM watch_owners WHERE rule=?",rule);
    if (granted) run(`INSERT INTO watch_owners(rule,channel,ownerMessage)
      SELECT ?,json_extract(payload,'$.channel'),id FROM owner_inbox WHERE seq=?`,rule,seq(a.cause));
    if (a.paused !== undefined)
      run(
        "UPDATE checks SET state=? WHERE rule=? AND state=?",
        a.paused ? "paused" : "pending",
        rule,
        a.paused ? "pending" : "paused",
      );
  }
  function maintenance() {
    run("UPDATE checks SET cues=NULL WHERE cues IS NOT NULL AND due<?",now()-86400000);
    run("DELETE FROM notices_sent WHERE at<?", now() - 86400000);
    run("DELETE FROM notice_seen WHERE at<?", now() - noticeMemory);
    run(
      "DELETE FROM checks WHERE state NOT IN ('pending','running','paused') AND due<?",
      now() - 30 * 86400000,
    );
    run(
      "DELETE FROM strategies WHERE rule>0 AND rule NOT IN (SELECT seq FROM watches) AND rule NOT IN (SELECT rule FROM checks)",
    );
  }
  function discard(job: Run) {
    run("UPDATE checks SET state='cancelled',run=NULL,cues=NULL WHERE run=? AND state='running'",job.id);
    changed();
  }
  return { idle, hasContext, contexts, contextCurrent, contextDone, migrate, strategy, configure, queue, invalidate, revoke, claim, defer, finish, discard, maintenance, pending, matchingCalendar, quietSources, relatedSources, acknowledgeSources };
}
