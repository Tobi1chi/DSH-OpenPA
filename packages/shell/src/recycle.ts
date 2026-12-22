import { chmodSync, constants, copyFileSync, lstatSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";

const groups = [
  { kind: "daylog", dirs: ["pa-mem", "daylog"], pattern: /^\d{4}-\d\d-\d\d(?:\.initial)?\.jsonl$/ },
  { kind: "trace", dirs: ["developer-traces"], pattern: /^(?:\d{10}|cycle-(?:initial|\d{4}-\d\d-\d\d))\.jsonl$/ },
];

// Only the two host-managed retention directories are considered. Never accept a path from a command.
export function recycledLogs(data: string) {
  const entries: { id: string; kind: string; original: string; bytes: number; location: string }[] = [];
  for (const { kind, dirs, pattern } of groups) {
    let dir = data;
    if (![...dirs, ".trash"].every(part => {
      dir = join(dir, part);
      return lstatSync(dir, { throwIfNoEntry: false })?.isDirectory();
    })) continue;
    for (const item of readdirSync(dir, { withFileTypes: true })) {
      const match = /^(.+)\.([a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12})$/.exec(item.name);
      if (!item.isFile() || !match || !pattern.test(match[1])) continue;
      const stat = lstatSync(join(dir, item.name), { throwIfNoEntry: false });
      if (stat?.isFile() && stat.nlink === 1)
        entries.push({ id: match[2], kind, original: match[1], bytes: stat.size, location: join(...dirs, ".trash", item.name) });
    }
  }
  return entries.sort((a, b) => a.location.localeCompare(b.location));
}

export function recycleCommand(data: string, args: string[]) {
  if (args.length === 0 || (args.length === 1 && args[0] === "list")) return recycledLogs(data);
  if (args.length !== 2 || args[0] !== "recover") throw Error("pa recycle list | recover <ID>");
  const entries = recycledLogs(data).filter(row => row.id === args[1]);
  if (entries.length !== 1) throw Error("没有唯一匹配的回收记录。");
  const item = entries[0];
  const dir = join(data, "recovered-logs");
  if (!lstatSync(dir, { throwIfNoEntry: false })) mkdirSync(dir, { mode: 0o700 });
  if (!lstatSync(dir).isDirectory()) throw Error("恢复目录不可用。");
  // Restore a copy away from live cursors. Replaying an old day into a new cycle
  // risks both overwriting the active log and duplicating already processed facts.
  const copy = item.id + "-" + item.original;
  const path = join(dir, copy);
  copyFileSync(join(data, item.location), path, constants.COPYFILE_EXCL);
  chmodSync(path, 0o600);
  return { ...item, recovered: join("recovered-logs", copy) };
}
