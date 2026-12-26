import { expect, it, vi } from "vitest";
import { download, load, missingHistory } from "./load.js";
import { connect, history } from "@midas/db";
import { localSeries } from "./csv.js";
it("上游超时退避重试三次", async () => {
  vi.useFakeTimers();
  try {
    const request = vi.fn().mockRejectedValue(Error("timeout"));
    const done = expect(download("fixture", request)).rejects.toThrow(
      "timeout",
    );
    await vi.runAllTimersAsync();
    await done;
    expect(request).toHaveBeenCalledTimes(3);
  } finally {
    vi.useRealTimers();
  }
});
it("导入保留原文，失败留痕且不改旧值", async () => {
  const db = connect(process.env.DATABASE_URL);
  const src = localSeries(["gold", "D", "USD/oz", crypto.randomUUID()]);
  const id = src.id,
    q = db.$client;
  try {
    const csv = "Date,Value\n2020-01-01,1500";
    const result = await load(db, src, "test", async () => csv);
    expect(result).toMatchObject({ count: 1, first: "2020-01-01" });
    await expect(
      load(db, src, "test", async () => {
        throw Error("timeout");
      }),
    ).rejects.toThrow();
    expect((await history(db, [id]))[0].value).toBe(1500);
    expect(
      (
        await q`select body from raw_payloads p join ingestion_runs r on r.id=p.run_id where r.series_id=${id}`
      )[0].body,
    ).toBe(csv);
    expect(
      (
        await q`select status from ingestion_runs where series_id=${id} order by id desc`
      )[0].status,
    ).toBe("error");
  } finally {
    await q`delete from observations where series_id=${id}`;
    await q`delete from data_issues where run_id in (select id from ingestion_runs where series_id=${id})`;
    await q`delete from raw_payloads where run_id in (select id from ingestion_runs where series_id=${id})`;
    await q`delete from ingestion_runs where series_id=${id}`;
    await q`delete from series where id=${id}`;
    await q.end();
  }
});

it("启动补缺只返回尚未成功落库的历史序列", async () => {
  const db = connect(process.env.DATABASE_URL);
  const a = localSeries([
    "gold",
    "D",
    "USD/oz",
    "boot-a-" + crypto.randomUUID(),
  ]);
  const b = localSeries([
    "gold",
    "D",
    "USD/oz",
    "boot-b-" + crypto.randomUUID(),
  ]);
  const q = db.$client;
  try {
    expect((await missingHistory(db, [a, b])).map((s) => s.id)).toEqual([
      a.id,
      b.id,
    ]);
    await load(db, a, "test", async () => "Date,Value\n2020-01-01,1500");
    await expect(
      load(db, b, "test", async () => {
        throw Error("boom");
      }),
    ).rejects.toThrow();
    expect((await missingHistory(db, [a, b])).map((s) => s.id)).toEqual([b.id]);
  } finally {
    for (const id of [a.id, b.id]) {
      await q`delete from observations where series_id=${id}`;
      await q`delete from data_issues where run_id in (select id from ingestion_runs where series_id=${id})`;
      await q`delete from raw_payloads where run_id in (select id from ingestion_runs where series_id=${id})`;
      await q`delete from ingestion_runs where series_id=${id}`;
      await q`delete from series where id=${id}`;
    }
    await q.end();
  }
});
