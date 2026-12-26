import { drizzle } from "drizzle-orm/postgres-js";
import { sql } from "drizzle-orm";
import postgres from "postgres";

export function connect(url?: string) {
  if (!url) throw Error("数据库地址未配置");
  return drizzle(
    postgres(url, { max: 4, idle_timeout: 15, onnotice: () => {} }),
  );
}
export type DB = ReturnType<typeof connect>;
export type Asset = "dow" | "sp" | "gold" | "fx";
export type Frequency = "Y" | "M" | "D";
export type Series = {
  id: string;
  provider: string;
  code: string;
  asset: Asset;
  unit?: "GBP/USD" | "GBP/oz";
  frequency: Frequency;
  basis: string;
  url: string;
};
export type Observation = { date: string; value: number | null };

export async function startRun(db: DB, s: Series, job: string) {
  return db.transaction(async (tx) => {
    const dataset = s.provider + "/" + s.frequency;
    const unit = s.unit ?? (s.asset === "gold" ? "USD/oz" : "points");
    await tx.execute(
      sql`insert into providers values(${s.provider}) on conflict do nothing`,
    );
    await tx.execute(
      sql`insert into datasets values(${dataset},${s.provider}) on conflict do nothing`,
    );
    await tx.execute(sql`insert into series(id,dataset_id,code,asset,frequency,unit,basis,source_url) values
 (${s.id},${dataset},${s.code},${s.asset},${s.frequency},${unit},${s.basis},${s.url}) on conflict do nothing`);
    const [run] = await tx.execute<{ id: number }>(
      sql`insert into ingestion_runs(job,series_id,status) values(${job},${s.id},'running') returning id`,
    );
    return run.id;
  });
}

export async function archive(
  db: DB,
  id: number,
  url: string,
  body: string,
  at = new Date(),
) {
  await db.execute(
    sql`insert into raw_payloads values(${id},${at.toISOString()},${url},${body})`,
  );
}

export async function failRun(db: DB, id: number, reason: string) {
  await db.transaction(async (tx) => {
    await tx.execute(
      sql`update ingestion_runs set status='error',error=${reason},finished_at=now() where id=${id}`,
    );
    await tx.execute(
      sql`insert into data_issues(run_id,detail) values(${id},${reason})`,
    );
  });
}

export async function save(db: DB, run: number, rows: Observation[]) {
  if (!rows.length) throw Error("无有效观测");
  await db.transaction(async (tx) => {
    const [s] = await tx.execute<{ id: string; frequency: Frequency }>(
      sql`select s.id,s.frequency from series s join ingestion_runs r on s.id=r.series_id where r.id=${run} for update of s`,
    );
    const span = { Y: "1 year", M: "1 month", D: "1 day" }[s.frequency];
    // 仅将新值与采集时刻之前的最近版本比较，原始文件单独保留。
    await tx.execute(sql`with incoming as (
 select x.date as start, (x.date + ${span}::interval - interval '1 day')::date as finish,x.value,p.fetched_at
 from jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) as x(date date,value numeric)
 cross join raw_payloads p where p.run_id=${run})
 insert into observations
 select ${s.id},i.start,i.finish,(i.fetched_at at time zone 'UTC')::date,i.fetched_at,i.value,
 case when i.value is null then 'missing' else 'ok' end,${run}
 from incoming i left join lateral (
 select value,run_id from observations where series_id=${s.id} and period_end=i.finish and available_at<=i.fetched_at
 order by available_at desc limit 1) old on true
 where old.run_id is null or i.value is distinct from old.value`);
    await tx.execute(sql`update series set first_period=least(first_period,${rows[0].date}::date),
 last_period=greatest(last_period,(${rows.at(-1)!.date}::date + ${span}::interval - interval '1 day')::date),
 last_updated_at=greatest(last_updated_at,(select fetched_at from raw_payloads where run_id=${run})) where id=${s.id}`);
    await tx.execute(
      sql`update ingestion_runs set status='ok',finished_at=now(),rows=${rows.length} where id=${run}`,
    );
  });
}

export async function history(db: DB, ids: string[], at = new Date()) {
  return Array.from(
    await db.execute<{ id: string; date: string; value: number | null }>(sql`
 select distinct on(series_id,period_end) series_id as id,period_start::text as date,value::float8 as value
 from observations where series_id in (${sql.join(
   ids.map((id) => sql`${id}`),
   sql`,`,
 )}) and available_at<=${at.toISOString()}
 order by series_id,period_end,available_at desc`),
  );
}
