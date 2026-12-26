import { archive, failRun, save, startRun, type DB } from "@midas/db";
import type { Source } from "./sources.js";

export async function download(url: string, request = fetch) {
  for (let i = 0; ; i++) {
    try {
      const zip = url.endsWith(".zip") || url.includes("/public-api/zip/");
      const r = await request(url, {
        signal: AbortSignal.timeout(zip ? 300000 : 45000),
      });
      if (!r.ok) throw Error("HTTP " + r.status);
      return zip
        ? "base64:" + Buffer.from(await r.arrayBuffer()).toString("base64")
        : await r.text();
    } catch (e) {
      if (i >= 2) throw e;
      await new Promise((resolve) => setTimeout(resolve, 500 * 2 ** i));
    }
  }
}

export async function load(
  db: DB,
  source: Source,
  job: string,
  get: typeof download = source.retrieve ?? download,
) {
  const run = await startRun(db, source, job);
  try {
    const body = await get(source.url);
    await archive(db, run, source.url, body);
    let rows = source.read(body);
    // 美国收盘后再等到 UTC 日期切换，避免把盘中价记为收盘。
    if (job === "daily") {
      const today = new Date().toISOString().slice(0, 10);
      rows = rows.filter((r) => r.date < today);
    }
    if (!rows.some((r) => r.value !== null)) throw Error("无有效观测");
    await save(db, run, rows);
    return {
      id: source.id,
      count: rows.length,
      first: rows[0].date,
      last: rows.at(-1)!.date,
    };
  } catch (e) {
    await failRun(db, run, String(e));
    throw e;
  }
}

export async function batch(db: DB, sources: Source[], job: string) {
  const cache = new Map<string, Promise<string>>();
  const results = await Promise.allSettled(
    sources.map(async (s) => {
      const result = await load(db, s, job, (url) => {
        if (!cache.has(url))
          cache.set(url, s.retrieve ? s.retrieve() : download(url));
        return cache.get(url)!;
      });
      console.log(result);
    }),
  );
  let failed = false;
  results.forEach((r, i) => {
    if (r.status === "rejected") {
      failed = true;
      console.error(sources[i].id, String(r.reason));
    }
  });
  if (failed) throw Error(job + " 采集未全部完成");
}

export async function missingHistory(db: DB, sources: readonly Source[]) {
  if (!sources.length) return [];
  const ids = sources.map((s) => s.id);
  const existing = await db.$client<{ id: string }[]>`
    select id from series
    where id = any(${ids}) and last_updated_at is not null
  `;
  const loaded = new Set(existing.map((r) => r.id));
  return sources.filter((s) => !loaded.has(s.id));
}
