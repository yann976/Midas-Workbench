import { connect, type DB } from "@midas/db";

let pool: DB | null = null;
function getPool() {
  if (!pool) pool = connect(process.env.READ_DATABASE_URL);
  return pool;
}

export async function closeHealthPool() {
  if (pool) {
    const current = pool;
    pool = null;
    await current.$client.end();
  }
}

export async function checkDatabase(timeoutMs = 3000) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const db = getPool();
    await Promise.race([
      db.$client`select 1`,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(Error("database timeout")), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

const noStore = { "cache-control": "no-store" };

export function healthResponse() {
  return Response.json(
    { status: "ok", timestamp: new Date().toISOString() },
    { status: 200, headers: noStore },
  );
}

export async function readyResponse(
  check: () => Promise<void> = checkDatabase,
) {
  const timestamp = new Date().toISOString();
  try {
    await check();
    return Response.json(
      { status: "ready", database: "ok", timestamp },
      { status: 200, headers: noStore },
    );
  } catch (e) {
    const name = e instanceof Error ? e.name : "Error";
    console.error("[ready] database check failed:", name);
    return Response.json(
      { status: "not_ready", database: "error", timestamp },
      { status: 503, headers: noStore },
    );
  }
}
