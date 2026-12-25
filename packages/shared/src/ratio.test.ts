import { expect, it } from "vitest";
import { ratio, joinPeriods } from "./index.js";
it("40000 / 2500 与非正分母、缺失分量", () => {
  expect(ratio(40000, 2500)).toEqual({ value: 16, status: "ok" });
  for (const n of [0, -1])
    expect(ratio(1, n)).toEqual({ value: null, status: "invalid_denominator" });
  expect(ratio(null, 1).status).toBe("missing_component");
  expect(ratio(1, null).value).toBeNull();
});
it("按日取并集，保留交接日与分量，不补休市日", () => {
  const data = Object.freeze([
    { id: "a", date: "2016-12-01", value: 40000 },
    { id: "b", date: "2016-12-01", value: 2500 },
    { id: "c", date: "2017-01-03", value: 1 },
    { id: "d", date: "2017-01-04", value: 5 },
  ]);
  const r = joinPeriods(data, [
    { from: "1960-01-01", stock: "a", gold: "b", freq: "M", basis: "月均" },
    { from: "2017-01-01", stock: "c", gold: "d", freq: "D", basis: "期货" },
  ]);
  expect(r.segments[1]).toMatchObject({ from: "2017-01-01", basis: "期货" });
  expect(r.points.map((p) => p.value)).toEqual([16, null, null]);
  expect(r.points[0]).toMatchObject({
    numerator: 40000,
    denominator: 2500,
    segment: 0,
  });
});
it("年均由完整十二个月计算，缺月不填充", () => {
  const data = Array.from({ length: 12 }, (_, i) => ({
    date: "1900-" + String(i + 1).padStart(2, "0") + "-01",
    id: "a",
    value: i + 1,
  }));
  const calc = (rows: typeof data) =>
    joinPeriods(
      [...rows, { id: "b", date: "1900-01-01", value: 2 }],
      [
        {
          from: "1900-01-01",
          stock: "a",
          gold: "b",
          freq: "Y",
          basis: "年均",
          monthlyStock: true,
        },
      ],
    ).points[0].value;
  expect(calc(data)).toBe(3.25);
  expect(calc(data.slice(1))).toBeNull();
});
