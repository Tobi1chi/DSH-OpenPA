import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { connectorConfigPath, type SourceConnector, type SourceItem, type SourceSink } from "@pa-sense/core";

interface Sample { at: string; application: string; running: string[] }
interface Change { seq: number; at: string; event: string; application: string }

const events = ["application_started", "application_closed", "active_application_changed"];
const expiryMs = 30_000;
const retentionMs = 7 * 86_400_000;
const path = (dir: string) => connectorConfigPath(dir, "desktop");

export function desktopEnabled(dir: string): boolean {
  return existsSync(path(dir)) && JSON.parse(readFileSync(path(dir), "utf8")).enabled === true;
}

export function setDesktopEnabled(dir: string, enabled: boolean) {
  mkdirSync(dirname(path(dir)), { recursive: true, mode: 0o700 });
  writeFileSync(path(dir), JSON.stringify({ enabled }) + "\n", { mode: 0o600 });
}

function open(dir: string) {
  if (!desktopEnabled(dir)) throw new Error("桌面来源未启用。");
  const db = new DatabaseSync(join(dirname(path(dir)), "desktop.sqlite"));
  db.exec(`
    PRAGMA busy_timeout=5000;
    PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS snapshot (id INTEGER PRIMARY KEY, payload TEXT);
    CREATE TABLE IF NOT EXISTS changes (seq INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT, event TEXT, application TEXT, delivered INTEGER DEFAULT 0);
    CREATE INDEX IF NOT EXISTS changes_time ON changes(at);
    CREATE INDEX IF NOT EXISTS changes_waiting ON changes(seq) WHERE delivered=0;
  `);
  return db;
}

function latest(db: DatabaseSync): Sample | undefined {
  const row = db.prepare("SELECT payload FROM snapshot WHERE id=1").get();
  return row && JSON.parse(String(row.payload));
}

function prune(db: DatabaseSync) {
  const cutoff = new Date(Date.now() - retentionMs).toISOString();
  db.prepare("DELETE FROM changes WHERE at<?").run(cutoff);
  db.prepare("DELETE FROM snapshot WHERE json_extract(payload,'$.at')<?").run(cutoff);
}

// Capture is a separate process. The host accepts records on stdin, never on a public port.
export async function ingestDesktop(dir: string, lines: AsyncIterable<string>) {
  using db = open(dir);
  const insert = db.prepare("INSERT INTO changes(at,event,application) VALUES (?,?,?)");
  const name = (s: unknown) => typeof s === "string" && s.length > 0 && s.length <= 256;
  for await (const line of lines) {
    if (!desktopEnabled(dir)) return;
    const { at, application, running }: Sample = JSON.parse(line);
    const t = Date.parse(at);
    if (!Number.isFinite(t) || Math.abs(Date.now() - t) > expiryMs || !name(application) ||
      !Array.isArray(running) || running.length > 512 || !running.every(name)) continue;
    const sample = { at: new Date(t).toISOString(), application, running: [...new Set(running)] };
    db.exec("BEGIN IMMEDIATE");
    const previous = latest(db);
    if (!previous || sample.at > previous.at) {
      // Reconnect after a gap establishes a new baseline. Missing samples cannot prove exits.
      if (previous && t - Date.parse(previous.at) <= expiryMs) {
        for (const app of sample.running) if (!previous.running.includes(app)) insert.run(sample.at, "application_started", app);
        for (const app of previous.running) if (!sample.running.includes(app)) insert.run(sample.at, "application_closed", app);
        if (previous.application !== application) insert.run(sample.at, "active_application_changed", application);
      }
      db.prepare("INSERT OR REPLACE INTO snapshot VALUES (1,?)").run(JSON.stringify(sample));
      prune(db);
    }
    db.exec("COMMIT");
  }
}

function item(row: Change): SourceItem {
  return { ref: "desktop:" + row.seq, at: row.at, kind: row.event,
    text: row.event + " " + row.application, meta: { application: row.application } };
}

export function createDesktopConnector(dir: string): SourceConnector {
  const db = open(dir);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;
  let active: Promise<void> | undefined;
  let nextPrune = 0;
  async function drain(sink: SourceSink) {
    if (Date.now() >= nextPrune) {
      prune(db);
      nextPrune = Date.now() + 60_000;
    }
    const sample = latest(db);
    const fresh = sample && Date.now() - Date.parse(sample.at) <= expiryMs;
    sink.state(fresh ? { status: "connected" } : { status: "reconnecting", detail: "等待新的桌面观测。" });
    for (const row of db.prepare("SELECT * FROM changes WHERE delivered=0 ORDER BY seq LIMIT 100").all() as unknown as Change[]) {
      if (stopped) return;
      const event = item(row);
      await sink.event({ id: String(row.seq), kind: row.event, at: row.at, summary: event.text, refs: [event.ref], data: event.meta });
      db.prepare("UPDATE changes SET delivered=1 WHERE seq=?").run(row.seq);
    }
  }
  return {
    id: "desktop", label: "桌面应用",
    capabilities: { push: true, days: false, search: true, read: true, observations: ["application"], events },
    start(sink) {
      const poll = () => {
        active = drain(sink).catch(() => {
          if (!stopped) sink.state({ status: "reconnecting", detail: "桌面变化暂未送达。" });
        }).finally(() => {
          if (!stopped) timer = setTimeout(poll, 1000).unref();
        });
        return active;
      };
      return poll();
    },
    async stop() {
      stopped = true;
      clearTimeout(timer);
      await active;
      db.close();
    },
    observe(since) {
      const sample = latest(db);
      if (!sample) return;
      const fresh = Date.now() - Date.parse(sample.at) <= expiryMs;
      const changes = since ? db.prepare(`
        SELECT event, count(*) AS count, max(seq) AS seq, application, at
        FROM changes WHERE at>? GROUP BY event ORDER BY seq DESC
      `).all(since).map(row => ({ event: String(row.event), count: Number(row.count), latest: item(row as unknown as Change) })) : [];
      if (!fresh && !changes.length) return;
      return { at: sample.at, state: fresh ? { application: sample.application } : {}, ...(since && { changes }) };
    },
    search(query, range, limit) {
      const rows = db.prepare(`SELECT * FROM changes WHERE at>=? AND at<? AND
        instr(lower(event || ' ' || application),lower(?))>0 ORDER BY seq DESC LIMIT ?`)
        .all(range.from ? new Date(range.from).toISOString() : "", range.to ? new Date(range.to).toISOString() : "Z", query, limit);
      return (rows as unknown as Change[]).map(item);
    },
    read(ref, around = 0) {
      const seq = Number(ref.slice("desktop:".length));
      const rows = db.prepare("SELECT * FROM changes WHERE seq BETWEEN ? AND ? ORDER BY seq=? DESC, seq")
        .all(seq - around, seq + around, seq) as unknown as Change[];
      return rows[0]?.seq === seq ? rows.map(item) : [];
    },
  };
}
