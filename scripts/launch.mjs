import { existsSync } from "node:fs";
import { spawn } from "node:child_process";
if (!existsSync("apps/web/.next/BUILD_ID") || !existsSync(".local/midas.env"))
  throw Error("请先按 README 完成本地初始化与构建。");
await import("./local-db.mjs");
const web = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "3100"],
  { cwd: "apps/web", stdio: "inherit" },
);
const worker = spawn(
  process.execPath,
  [
    "--env-file=.local/midas.env",
    "--import",
    "tsx",
    "apps/worker/src/index.ts",
    "schedule",
  ],
  { stdio: "inherit" },
);
web.on("exit", (code) => {
  worker.kill();
  process.exitCode = code ?? 1;
});
worker.on("exit", (code) => {
  if (code) console.error("定时采集已停止，请检查网络或数据库。");
});
