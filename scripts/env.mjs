import { existsSync } from "node:fs";
import { spawn } from "node:child_process";
if (existsSync(".local/midas.env")) process.loadEnvFile(".local/midas.env");
const child = spawn(
  process.execPath,
  [process.env.npm_execpath, ...process.argv.slice(2)],
  { stdio: "inherit" },
);
child.on("exit", (code) => {
  process.exitCode = code ?? 1;
});
