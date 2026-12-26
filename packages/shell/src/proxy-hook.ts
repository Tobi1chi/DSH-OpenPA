// 由 bin/pa.mjs 用 --import 预加载，在 DSH 开始联网之前把转发口开好。放在单独的线程里，主线程忙时不拖慢连接。
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { currentRoute, serve, type SystemProxy } from "./proxy.ts";

const { PA_PROXY_PORT: port, PA_PROXY_SYSTEM: system, PA_PROXY_OWNER: owner } = process.env;

if (!isMainThread) {
  if (workerData?.paProxy) {
    const known = JSON.parse(system || "{}") as SystemProxy;
    await serve(Number(port), () => currentRoute(known), line => console.log(line));
    parentPort?.postMessage("ready");
  }
} else if (port && !owner) { // 子进程会继承 --import 和环境变量，只有 PA 主进程开转发口
  process.env.PA_PROXY_OWNER = String(process.pid);
  const open = () => new Promise<void>((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { execArgv: [], workerData: { paProxy: true } });
    let ready = false;
    worker.once("message", () => { ready = true; worker.unref(); resolve(); });
    worker.on("error", error => { console.error(`代理转发口出错：${error.message}`); if (!ready) reject(error); });
    worker.once("exit", () => { if (ready) setTimeout(() => open().catch(() => {}), 500).unref(); });
  });
  await open();
}
