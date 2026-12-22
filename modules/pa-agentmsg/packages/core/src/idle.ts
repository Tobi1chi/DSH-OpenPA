import { randomUUID } from "node:crypto";
import { channel } from "node:diagnostics_channel";
import { deadline, refuse } from "./text.ts";
import type { openStore } from "./store.ts";
import type { WatchArgs } from "./types.ts";

const trace = channel("pa.trace");
const minute = 60_000;

type Clock = {
  due: number;
  run: string | null;
  observed: number | null;
  outcome: string;
  topic: string | null;
};

export interface IdleRun {
  id: string;
  start: number;
  since: number | null;
  topic: string | null;
  task?: string;
}

// The clock reserves the next opportunity. An explicit user-facing tool
// call has its own delivery authorization, independent of this timer.
export function idleClock(
  store: ReturnType<typeof openStore>,
  now: () => number,
  setting: () => WatchArgs | undefined,
) {
  const { run, get, tx } = store;
  run("CREATE TABLE IF NOT EXISTS idle_clock(id INTEGER PRIMARY KEY, due INTEGER, run TEXT, observed INTEGER, outcome TEXT, topic TEXT)");
  const read = () => get<Clock>("SELECT * FROM idle_clock WHERE id=1");
  function init(minutes: number) {
    const config = setting();
    // Preserve explicit overrides, including the paused flag, across upgrades.
    const every = config?.edit ? config.every ?? minutes : minutes;
    run("INSERT OR REPLACE INTO strategies VALUES(-1,?,?)",
      JSON.stringify({ ...config, target: "fork", idle: true, every }), +!!config?.paused);
    run("INSERT OR IGNORE INTO idle_clock(id,due,outcome) VALUES(1,?,'waiting')", now() + every * minute);
    // A stopped process cannot submit an old callback. Keep the reserved deadline.
    run("UPDATE idle_clock SET run=NULL,outcome='interrupted' WHERE id=1 AND run IS NOT NULL");
  }
  function status() {
    const row = read();
    return row && { nextAt: new Date(row.due).toISOString(), lastOutcome: row.outcome, exploration: row.topic };
  }
  function edit(a: WatchArgs, every: number) {
    const prior = read()?.due;
    const due = a.at ? deadline(a.at, now()) : a.every || !prior ? now() + every * minute : prior;
    if (a.at && due <= now()) refuse("invalid", "请设置未来时间");
    run("UPDATE idle_clock SET due=?,run=NULL,outcome=? WHERE id=1", due, a.paused ? "paused" : "waiting");
  }
  function claim(): IdleRun | undefined {
    const start = now();
    const row = read();
    if (!row || row.run || row.due > start) return;
    const config = setting();
    if (!config?.every || config.paused) return;
    const id = randomUUID();
    // Reserve the fallback before inference, so a crash cannot replay a side effect.
    if (!run("UPDATE idle_clock SET run=?,due=?,outcome='running' WHERE id=1 AND run IS NULL AND due<=?",
      id, start + config.every * minute, start).changes) return;
    trace.publish({ action: "heartbeat.start", watchId: "idle-main", runId: id });
    return { id, start, since: row.observed, topic: row.topic, task: config.task };
  }
  function current(job: IdleRun) {
    return read()?.run === job.id && !setting()?.paused;
  }
  function dueFor(next?: string) {
    const t = now();
    const fallback = setting()?.every ?? 30;
    if (!next) return t + fallback * minute;
    const at = deadline(next, t);
    return Math.min(t + 24 * 60 * minute, Math.max(at, t + Math.min(10, fallback) * minute));
  }
  function finish(job: IdleRun, outcome: "quiet" | "progress" | "cancelled" | "failed",
    result: { due?: number; topic?: string; messageId?: string; observationsRead?: boolean } = {}) {
    return tx(() => {
      if (!current(job)) return;
      const completed = outcome === "quiet" || outcome === "progress";
      const due = (completed && result.due) || dueFor();
      const messageId = result.messageId;
      const status = completed && messageId ? "appended" : outcome;
      // An unavailable connector or policy must not consume the observation
      // window. A confirmed tool write survives a malformed final summary.
      const observed = completed && result.observationsRead !== false ? job.start : null;
      const project = completed || outcome === "failed" && messageId ? result.topic ?? null : null;
      run(`UPDATE idle_clock SET run=NULL,due=?,outcome=?,observed=coalesce(?,observed),
        topic=coalesce(?,topic) WHERE id=1`, due, status, observed, project);
      trace.publish({action:"heartbeat.finish",watchId:"idle-main",runId:job.id,status,messageId,
        topicId:result.topic,elapsedMs:now()-job.start,nextAt:due});
      return { status, messageId };
    });
  }
  return { init, status, edit, claim, current, dueFor, finish };
}
