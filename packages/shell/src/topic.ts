// Convert convenient topic and message syntax into the existing discussion
// tool's single JSON argument. Keep tool lookup, approval and validation in DSH.
export function discussionCommand(argv: string[], stdin?: string) {
  const [group, subcommand, ...tail] = argv;
  const op = subcommand === "list" ? "ls" : subcommand;
  const direct = group === "topic";
  if (!op || argv.includes("--help") || (direct && op.trimStart().startsWith("{"))) return;
  if (!direct && !(group === "msg" && (["post","reply","request","inbox","answer"].includes(op)
    || op === "read" && tail[0]?.startsWith("T-")))) return;
  const ref = /^(T|m)-[0-9]+$/.test(tail[0]) ? tail.shift() : undefined;
  const pipe = stdin?.trim();
  if (pipe && tail.length) throw new SyntaxError("Use one JSON source");
  let opts: unknown;
  if (tail[0] === "--version" && tail.length === 2 && /^\d+$/.test(tail[1])) opts = { version: Number(tail[1]) };
  else if (tail[0] === "--unread" && tail.length === 1) opts = {};
  else if (tail.length <= 1) opts = JSON.parse(tail[0] ?? (pipe || "{}"));
  else throw new SyntaxError("Expected one JSON argument");
  if (!opts || typeof opts !== "object" || Array.isArray(opts)) throw new SyntaxError("Expected an object");
  const key = op === "reply" || op === "answer" ? "replyTo" : "topic";
  if (("op" in opts && opts.op !== op) ||
      (ref && key in opts && (opts as Record<string,unknown>)[key] !== ref)) throw new SyntaxError("Conflicting topic arguments");
  return ["topic", JSON.stringify({ ...opts, op, ...(ref && { [key]: ref }) })];
}

export const discussionHelp = [
  "pa topic ls | create JSON | read T-N | edit T-N JSON | follow T-N | followers T-N | unfollow T-N | close T-N --version N",
  "pa msg post T-N JSON | reply m-N JSON | read T-N --unread | request T-N JSON | inbox | answer m-N JSON",
  '创建用 {"title":"…","body":"…"}，续帖用 {"body":"…"}。JSON 可从 stdin 读入。',
].join("\n");
