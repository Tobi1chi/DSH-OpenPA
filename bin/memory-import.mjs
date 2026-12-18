import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { PaMemory } from "@pa-mem/core";

const usage = `bin/pa memory-import [--dry-run] <priors.json|->
Offline cold start. Import once into an empty PA_RUN before starting PA.
--dry-run validates in memory only. Use - for stdin. Output is a JSON summary.
{"version":1,
 "L0":[{"id":"a","kind":"external","origin":"project notes","text":"We built a radio."}],
 "L1":[{"id":"b","text":"We built a radio.","evidence":[{"ref":"L0/a","quote":"We built a radio."}]}],
 "L2":[{"doc":"self","id":"c","title":"Experience","content":"I have built a radio.","refs":["L1/b"]}]}
L0 kind: user (actual user words), external or fiction. Optional at: ISO timestamp.
L1 and L2 may be omitted. L2 doc: user or self. IDs: letters A-Z, digits, _ and -.`;

export function importMemory(args, env, alive) {
  const { values, positionals } = parseArgs({ args, allowPositionals: true,
    options: { "dry-run": { type: "boolean" }, help: { type: "boolean", short: "h" } } });
  if (values.help) return console.log(usage);
  if (positionals.length !== 1) throw new Error(usage);
  const dryRun = Boolean(values["dry-run"]);
  if (!dryRun && alive()) throw new Error("请在 PA 停止时导入先验");
  const file = positionals[0];
  const input = readFileSync(file === "-" ? 0 : file, "utf8");
  let pack;
  try { pack = JSON.parse(input); }
  catch { throw new Error("先验文件必须是有效的 UTF-8 JSON"); }
  const e = env({ readOnly: true });
  const limits = { user: Number(e.PA_L2_USER_TOKENS ?? 8192), self: Number(e.PA_L2_SELF_TOKENS ?? 8192) };
  const dbPath = dryRun ? ":memory:" : e.PA_MEMORY_DB;
  process.umask(0o077);
  const memory = new PaMemory({ dbPath, limits });
  let result;
  try { result = memory.importPriors(pack); }
  finally { memory.close(); }
  if (!dryRun) {
    const reopened = new PaMemory({ dbPath, limits });
    try {
      const cycle = reopened.layers.cycle();
      const raw = new Map(pack.L0.map(r => [`L0/${r.id}`, `prior-${r.kind}:${r.id}:0`]));
      const missing = reopened.recalledFacts([...raw.values()].map(id => `L0/${id}`), raw.size).length !== raw.size ||
        pack.L1?.some(f => {
          const spans = reopened.factEvidence(f.id);
          return reopened.getFact(f.id)?.text !== f.text || f.evidence.some(e =>
            !spans.some(s => s.ref === raw.get(e.ref) && s.quote === e.quote));
        }) ||
        pack.L2?.some(e => !cycle.text.includes(`[L2/${e.doc}/${e.id} v1] ${e.title}\n${e.content}`));
      if (missing) throw new Error("已提交，但重开核对失败。请保留此库排查，勿重复导入。");
    } finally { reopened.close(); }
  }
  console.log(JSON.stringify({ dryRun, reopened: !dryRun, ...result }));
}
