import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, writeFileSync, unlinkSync } from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import { resolve } from "node:path";

const dir = resolve(".local/pg16");
const bin = (name) =>
  resolve(
    "node_modules/@embedded-postgres/windows-x64/native/bin",
    name + ".exe",
  );
const run = (name, ...args) =>
  execFileSync(bin(name), args, { stdio: "inherit", windowsHide: true });
const running = () =>
  spawnSync(bin("pg_ctl"), ["status", "-D", dir], {
    stdio: "ignore",
    windowsHide: true,
  }).status === 0;
if (process.argv[2] === "stop") {
  if (running()) run("pg_ctl", "stop", "-D", dir, "-m", "fast");
} else {
  mkdirSync(".local", { recursive: true });
  if (!existsSync(dir)) {
    const password = randomBytes(24).toString("hex"),
      reader = randomBytes(24).toString("hex");
    const url = (name, secret) =>
      "postgres://" + name + ":" + secret + "@127.0.0.1:55432/postgres";
    const writer = "DATABASE_URL=" + url("midas", password) + "\n";
    const read = "READ_DATABASE_URL=" + url("midas_reader", reader) + "\n";
    const files = [".local/midas.env", "apps/web/.env.local"];
    if (files.some((f) => existsSync(f)))
      throw Error("已有本地配置，请检查 .local 和 apps/web/.env.local");
    writeFileSync(".local/init-password", password, { flag: "wx" });
    try {
      run(
        "initdb",
        "-U",
        "midas",
        "-D",
        dir,
        "-E",
        "UTF8",
        "--locale=C",
        "--auth=scram-sha-256",
        "--pwfile=" + resolve(".local/init-password"),
      );
    } finally {
      unlinkSync(".local/init-password");
    }
    writeFileSync(files[0], writer + read, { flag: "wx" });
    writeFileSync(files[1], read, { flag: "wx" });
  }
  if (!running())
    run(
      "pg_ctl",
      "start",
      "-D",
      dir,
      "-l",
      resolve(".local/pg.log"),
      "-o",
      "-h 127.0.0.1 -p 55432 -c timezone=UTC",
      "-w",
    );
}
