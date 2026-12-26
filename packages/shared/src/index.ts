export type Segment = {
  from: string;
  stock: string;
  gold: string;
  fx?: string;
  freq: "Y" | "M" | "D";
  basis: string;
  monthlyStock?: boolean;
};
type Row = { id: string; date: string; value: number | null };
// 只核对最新窗口，绝不以备用值替换 FRED 已经发布的历史或空值。
export function verifiedTail(rows: readonly Row[], goldId = "XAU") {
  const main = rows
    .filter((r) => r.id === "SP500")
    .sort((a, b) => a.date.localeCompare(b.date));
  const overlap = main.filter((r) => r.value !== null).slice(-30);
  const other = rows.filter((r) => r.id === "CBOE");
  const prices = new Map(other.map((r) => [r.date, r.value]));
  if (
    overlap.length !== 30 ||
    overlap.some((r) => prices.get(r.date) !== r.value)
  )
    return [];
  const dates = (id: string) =>
    new Set(
      rows
        .filter((r) => r.id === id && r.value !== null && r.value > 0)
        .map((r) => r.date),
    );
  const gold = dates(goldId),
    dow = dates("DJIA");
  return other.filter(
    (r) =>
      r.date > main.at(-1)!.date &&
      r.value !== null &&
      r.value > 0 &&
      [1, 2, 3, 4, 5].includes(new Date(r.date).getUTCDay()) &&
      gold.has(r.date) &&
      dow.has(r.date),
  );
}
export function ratio(stock: number | null, gold: number | null) {
  if (stock === null || gold === null)
    return { value: null, status: "missing_component" } as const;
  if (gold <= 0 || !Number.isFinite(stock / gold))
    return { value: null, status: "invalid_denominator" } as const;
  return { value: stock / gold, status: "ok" } as const;
}

// 以观测期首日作为横轴。跨频段分别聚合两边，禁止跨期借用观测。
function periods(rows: readonly Row[], id: string, s: Segment, end: string) {
  const groups = new Map<string, (number | null)[]>();
  for (const row of rows) {
    if (row.id !== id || row.date < s.from || row.date >= end) continue;
    const date =
      s.freq === "D"
        ? row.date
        : s.freq === "M"
          ? row.date.slice(0, 7) + "-01"
          : row.date.slice(0, 4) + "-01-01";
    const group = groups.get(date) ?? [];
    group.push(row.value);
    groups.set(date, group);
  }
  const result = new Map<string, number | null>();
  for (const [date, values] of groups) {
    const complete = !(
      s.monthlyStock &&
      id === s.stock &&
      s.freq === "Y" &&
      values.length !== 12
    );
    result.set(
      date,
      complete && values.every((v) => v !== null)
        ? values.reduce((a, b) => a + b, 0) / values.length
        : null,
    );
  }
  return result;
}
export function joinPeriods(rows: readonly Row[], segments: Segment[]) {
  const points = segments.flatMap((s, segment) => {
    const end = segments[segment + 1]?.from ?? "9999-12-31";
    const stocks = periods(rows, s.stock, s, end),
      gold = periods(rows, s.gold, s, end);
    const fx = s.fx ? periods(rows, s.fx, s, end) : undefined;
    const dates = [...new Set([...stocks.keys(), ...gold.keys()])].sort();
    return dates.map((date) => {
      const numerator = stocks.get(date) ?? null,
        quote = gold.get(date) ?? null,
        rate = fx?.get(date);
      const denominator = !fx
        ? quote
        : quote !== null && rate != null && Number.isFinite(rate) && rate > 0
          ? quote / rate
          : null;
      return {
        date,
        segment,
        numerator,
        denominator,
        ...ratio(numerator, denominator),
      };
    });
  });
  return { segments, points };
}
export type ChartData = ReturnType<typeof joinPeriods>;

// 必须先在同一天配对，再选月内最后一个有效值。单边休市不借用前日分量。
export function monthEnds(
  rows: readonly Row[],
  segments: Segment[],
): ChartData {
  const paired = joinPeriods(
    rows,
    segments.map((s) => ({ ...s, freq: "D" })),
  );
  const months = new Map<string, ChartData["points"][number]>();
  for (const p of paired.points) {
    const day = new Date(p.date).getUTCDay();
    if (day === 0 || day === 6) continue;
    const key = p.date.slice(0, 7);
    const prev = months.get(key);
    if (!prev || p.value !== null || prev.value === null) months.set(key, p);
  }
  const points: ChartData["points"] = [];
  for (const p of months.values()) {
    const prev = points.at(-1);
    if (prev) {
      const cursor = new Date(prev.date);
      cursor.setUTCDate(1);
      while (
        cursor.setUTCMonth(cursor.getUTCMonth() + 1) <
        Date.parse(p.date.slice(0, 7) + "-01")
      ) {
        points.push({
          date: cursor.toISOString().slice(0, 10),
          segment: prev.segment,
          numerator: null,
          denominator: null,
          ...ratio(null, null),
        });
      }
    }
    points.push(p);
  }
  return { segments, points };
}
