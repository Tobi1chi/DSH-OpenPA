import { createServer, type Socket } from "node:net";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { execFileSync } from "node:child_process";
import { accessSync, constants, chmodSync, existsSync } from "node:fs";
import { isAbsolute, resolve } from "node:path";
import { arch, homedir, release, type } from "node:os";

export const client = resolve(import.meta.dirname, "../cli");
export const quote = (v: string) => "'" + v.replaceAll("'", "'\\''") + "'";
export function environment(path: string, cwd: string) {
  if (!isAbsolute(path)) throw new Error("Shell 需要绝对路径 " + path);
  accessSync(path, constants.X_OK);
  const version = execFileSync(path, ["--version"], { encoding: "utf8", timeout: 3000 }).match(/\d+\.\d+(?:\.\d+)?/)?.[0] ?? "unknown";
  const os = process.platform === "darwin" ? "macOS " + execFileSync("/usr/bin/sw_vers", ["-productVersion"], { encoding: "utf8" }).trim() : type() + " " + release();
  return ["Environment:", "OS: " + os + " (" + arch() + ")", "Shell: " + path + " " + version,
    "CWD: " + cwd, "Timezone: " + Intl.DateTimeFormat().resolvedOptions().timeZone].join("\n");
}

export function failure(code: number, message: string) {
  return { code, error: { code: ["", "FAILED", "INVALID_ARGUMENT", "DENIED", "UNAVAILABLE"][code], message } };
}
export interface Request { requestId: string; argv: string[]; stdin?: string }
export async function channel(signal: AbortSignal, dispatch: (r: Request, signal: AbortSignal) => Promise<unknown>) {
  // DSH's Linux workspace-write sandbox mounts a private /tmp.
  const runtime = process.platform === "linux" && process.getuid ? `/run/user/${process.getuid()}` : "/tmp";
  const path = resolve(existsSync(runtime) ? runtime : homedir(), `.pa-${randomUUID()}.sock`);
  const sockets = new Set<Socket>();
  const seen = new Set<string>();
  let queue = Promise.resolve();
  const server = createServer(socket => {
    const stop = new AbortController();
    const current = AbortSignal.any([signal, stop.signal]);
    sockets.add(socket);
    socket.on("error", () => socket.destroy());
    socket.on("close", () => { sockets.delete(socket); stop.abort(); });
    let raw = "";
    socket.setEncoding("utf8").on("data", part => {
      raw += part;
      if (raw.length > 1024 * 1024) return socket.destroy();
      if (!raw.includes("\n")) return;
      socket.removeAllListeners("data");
      queue = queue.then(async () => {
        current.throwIfAborted();
        const r: Request = JSON.parse(raw);
        if (typeof r.requestId !== "string" || seen.has(r.requestId) || !Array.isArray(r.argv)
          || !r.argv.every(a => typeof a === "string") || (r.stdin != null && typeof r.stdin !== "string")) throw new SyntaxError();
        seen.add(r.requestId);
        const body = await dispatch(r, current);
        socket.end(JSON.stringify(body));
      }).catch(err => { socket.end(JSON.stringify(err instanceof SyntaxError || err instanceof RangeError || err?.code?.startsWith("ERR_PARSE_ARGS") ?
        failure(2, "参数错误，请查看 --help") : failure(1, "操作未完成，请先核对回执"))); });
    });
  });
  server.listen(path);
  await once(server, "listening");
  chmodSync(path, 0o600);
  let closed = false;
  const close = () => {
    if (closed) return queue;
    closed = true;
    signal.removeEventListener("abort", close);
    server.close();
    for (const s of sockets) s.destroy();
    return queue;
  };
  signal.addEventListener("abort", close, { once: true });
  if (signal.aborted) { await close(); signal.throwIfAborted(); }
  return { path, close };
}

// A private mount namespace with only the executable closure, one socket and disposable scratch.
export function isolation(shell: string) {
  if (process.platform !== "linux") return;
  const files = new Set([shell, process.execPath, "/bin/cat", "/usr/bin/head", "/usr/bin/grep", "/usr/bin/env"]);
  const args = ["--unshare-all", "--die-with-parent", "--new-session", "--cap-drop", "ALL", "--clearenv",
    "--setenv", "PATH", "/cli:/usr/bin:/bin", "--setenv", "PA_CHANNEL", "/channel", "--tmpfs", "/tmp", "--chdir", "/tmp", "--dev", "/dev"];
  try {
    for (const file of [...files]) {
      const libs = execFileSync("ldd", [file], { encoding: "utf8", timeout: 3000 });
      for (const match of libs.matchAll(/(?:^|\s)(\/\S+)\s+\(/gm)) files.add(match[1]);
    }
    for (const file of files) args.push("--ro-bind", file, file);
    args.push("--ro-bind", process.execPath, "/cli/node", "--ro-bind", client + "/pa", "/cli/pa");
    execFileSync("/usr/bin/bwrap", [...args, shell, "-c", "node --version"], { timeout: 3000, stdio: "ignore" });
    return args;
  } catch { return; }
}
