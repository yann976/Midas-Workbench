import { it, expect } from "vitest";
import { connect, startRun, save, archive, history } from "./index.js";
it("按实际可用时间保留版本，重复入库不新增观测", async () => {
  const db = connect(process.env.DATABASE_URL);
  const id = "test-" + crypto.randomUUID();
  try {
    for (const [n, value] of [50, 51, 51].entries()) {
      const run = await startRun(
        db,
        {
          id,
          provider: id,
          asset: "dow",
          frequency: "D",
          code: id,
          url: "fixture",
          basis: "test",
        },
        "test",
      );
      await archive(
        db,
        run,
        "fixture",
        String(value),
        new Date("2020-02-0" + (n + 1)),
      );
      await save(db, run, [{ date: "2020-01-01", value }]);
    }
    const asOf = (date: string) => history(db, [id], new Date(date));
    expect(await asOf("2020-01-31")).toEqual([]);
    expect((await asOf("2020-02-01"))[0].value).toBe(50);
    expect((await asOf("2020-02-03"))[0].value).toBe(51);
    expect(
      await db.$client`select * from observations where series_id=${id}`,
    ).toHaveLength(2);
  } finally {
    const q = db.$client;
    await q`delete from observations where series_id=${id}`;
    await q`delete from raw_payloads where run_id in (select id from ingestion_runs where series_id=${id})`;
    await q`delete from ingestion_runs where series_id=${id}`;
    await q`delete from series where id=${id}`;
    await q`delete from datasets where provider=${id}`;
    await q`delete from providers where code=${id}`;
    await q.end();
  }
});
