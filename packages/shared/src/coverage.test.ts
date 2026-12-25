import { it, expect } from "vitest";
import { joinPeriods, verifiedTail } from "./index.js";
const date = (n: number) =>
  new Date(Date.UTC(2024, 0, n)).toISOString().slice(0, 10);
const rows = Array.from({ length: 31 }, (_, i) =>
  ["SP500", "CBOE", "GC", "DJIA"].flatMap((id) =>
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
  for (const id of ["DJIA", "GC", "SP500"])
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
