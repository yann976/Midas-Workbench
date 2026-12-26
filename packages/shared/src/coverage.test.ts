import { it, expect } from "vitest";
import { monthEnds, joinPeriods, verifiedTail } from "./index.js";
const date = (n: number) =>
  new Date(Date.UTC(2024, 0, n)).toISOString().slice(0, 10);
const rows = Array.from({ length: 31 }, (_, i) =>
  ["SP500", "CBOE", "XAU", "DJIA"].flatMap((id) =>
    i === 30 && id === "SP500" ? [] : [{ id, date: date(i + 1), value: i + 1 }],
  ),
).flat();
it("仅补核验过的尾部，不写回主序列，主源发布后优先", () => {
  expect(verifiedTail(rows)).toEqual([
    { id: "CBOE", date: date(31), value: 31 },
  ]);
  for (const value of [null, 42])
    expect(
      verifiedTail([...rows, { id: "SP500", date: date(31), value }]),
    ).toEqual([]);
  for (const id of ["DJIA", "XAU", "SP500"])
    expect(verifiedTail(rows.filter((r) => r.id !== id))).toEqual([]);
  expect(
    verifiedTail(
      rows.map((r) =>
        r.id === "CBOE" && r.date === date(10) ? { ...r, value: 123 } : r,
      ),
    ),
  ).toEqual([]);
});
it("回推与年均分别配对，缺值留空", () => {
  const r = joinPeriods(
    [
      { id: "old", date: "1896-01-01", value: 20 },
      { id: "close", date: "1896-01-01", value: 10 },
      { id: "new", date: "1897-01-01", value: 33 },
    ],
    [
      {
        from: "1792-01-01",
        freq: "Y",
        stock: "old",
        gold: "close",
        basis: "年末回推",
      },
      {
        from: "1897-01-01",
        freq: "Y",
        stock: "new",
        gold: "mean",
        basis: "年均",
      },
    ],
  );
  expect(r.points.map((p) => p.value)).toEqual([2, null]);
});

it("只用最近共同交易日，实际日期优先，月份无配对时断线", () => {
  const rows = [
    ["D", "2024-01-02", 100],
    ["G", "2024-01-02", 10],
    ["D", "2024-01-31", 40000],
    ["G", "2024-01-31", 2500],
    ["D", "2024-02-29", 35000],
    ["G", "2024-02-28", 2000],
    ["D", "2024-04-19", 60],
    ["G", "2024-04-19", 5],
    ["D", "2024-04-22", 70],
    ["G", "2024-04-22", null],
    ["GC", "2024-04-22", 1],
  ] as const;
  const series = monthEnds(
    rows.map(([id, date, value]) => ({ id, date, value })).reverse(),
    [{ from: "2024-01-01", stock: "D", gold: "G", freq: "M", basis: "spot" }],
  );
  expect(series.points.map((p) => p.value)).toEqual([16, null, null, 12]);
  expect(series.points.at(-1)?.date).toBe("2024-04-19");
  expect(series.points[0].date).toBe("2024-01-31");
});

it("同月新报价只更新一个点，周末和无效金价均不参与", () => {
  const segments = [
    {
      from: "2026-01-01",
      stock: "stock",
      gold: "XAU",
      freq: "M" as const,
      basis: "现货",
    },
  ];
  const pair = (date: string, value: number) => [
    { date, id: "stock", value: 40000 },
    { date, id: "XAU", value },
  ];
  const initial = pair("2026-01-29", 2000);
  expect(monthEnds(initial, segments).points[0].value).toBe(20);
  const updated = monthEnds(
    [
      ...initial,
      ...pair("2026-01-30", 2500),
      ...pair("2026-01-31", 10),
      ...pair("2026-02-02", 0),
    ],
    segments,
  );
  expect(updated.points.map((p) => [p.date, p.value, p.status])).toEqual([
    ["2026-01-30", 16, "ok"],
    ["2026-02-02", null, "invalid_denominator"],
  ]);
});
