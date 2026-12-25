import { parse } from "csv-parse/sync";
import type { Observation, Series, Frequency } from "@midas/db";
export type Source = Series & { read: (body: string) => Observation[] };
export function period(input: string, f: Frequency) {
  const date =
    f === "Y" && /^\d{4}$/.test(input)
      ? input + "-01-01"
      : f === "M" && /^\d{4}-\d\d$/.test(input)
        ? input + "-01"
        : input;
  if (
    !/^\d{4}-\d\d-\d\d$/.test(date) ||
    !Number.isFinite(Date.parse(date)) ||
    new Date(date).toISOString().slice(0, 10) !== date
  )
    throw Error("日期无效");
  return f === "Y"
    ? date.slice(0, 4) + "-01-01"
    : f === "M"
      ? date.slice(0, 7) + "-01"
      : date;
}
function value(text: string) {
  if (!/^-?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(text))
    throw Error("数值缺失或无效");
  const n = Number(text.replaceAll(",", ""));
  if (!Number.isFinite(n)) throw Error("数值越界");
  return n;
}

export function table(
  body: string,
  freq: Frequency,
  dateName: string,
  column: string,
  allowBlank = false,
) {
  const lines: string[][] = parse(body, {
    bom: true,
    trim: true,
    relax_column_count: true,
  });
  const start = lines.findIndex((r) =>
    r.some((c) => c.toLowerCase() === dateName),
  );
  if (start < 0) throw Error("未找到日期列");
  const headers = lines[start].map((c) => c.toLowerCase());
  const i = headers.indexOf(dateName),
    j = column
      ? headers.indexOf(column)
      : headers.findIndex((c) => ["close", "value", "price"].includes(c));
  if (j < 0) throw Error("未找到价格列");
  const seen = new Set<string>();
  return lines
    .slice(start + 1)
    .map((r, k) => {
      try {
        const date = period(r[i], freq);
        if (seen.has(date)) throw Error("观测期重复");
        seen.add(date);
        return { date, value: allowBlank && r[j] === "" ? null : value(r[j]) };
      } catch (e) {
        throw Error("第 " + (start + k + 2) + " 行: " + String(e), {
          cause: e,
        });
      }
    })
    .sort((a, b) => a.date.localeCompare(b.date));
}

const data = "https://cdn.jsdelivr.net/gh/datasets/";
const goldUrl = data + "gold-prices@main/data/monthly.csv";
export const historySources: Source[] = [
  {
    id: "stevedata",
    code: "DJIA",
    provider: "stevedata",
    asset: "dow",
    frequency: "D",
    basis: "历史道指收盘",
    url: "https://vincentarelbundock.github.io/Rdatasets/csv/stevedata/DJIA.csv",
    read: (b) =>
      table(b, "D", "date", "value").filter((r) => r.date >= "1896-10-07"),
  },
  {
    id: "shiller",
    code: "SP500",
    provider: "Shiller · DataHub",
    asset: "sp",
    frequency: "M",
    basis: "月均，早期为历史重构",
    url: data + "s-and-p-500@main/data/data.csv",
    read: (b) => table(b, "M", "date", "sp500"),
  },
  {
    id: "green",
    code: "Gold",
    provider: "Green · DataHub",
    asset: "gold",
    frequency: "Y",
    basis: "年度平均金价",
    url: goldUrl,
    read: (b) => {
      const rows = table(b, "M", "date", "price").filter(
        (r) => r.date < "1960",
      );
      // DataHub 将同一年度价格列在十二个月中。先验证，再按年保存一次。
      return rows
        .filter((r) => r.date.endsWith("01-01"))
        .map((r, k) => {
          const year = rows.slice(k * 12, k * 12 + 12);
          if (
            year.length !== 12 ||
            year.some(
              (t) =>
                t.value !== r.value ||
                t.date.slice(0, 4) !== r.date.slice(0, 4),
            )
          )
            throw Error("历史金价的年度结构发生变化");
          return r;
        });
    },
  },
  {
    id: "worldbank",
    code: "Gold",
    provider: "World Bank · DataHub",
    asset: "gold",
    frequency: "M",
    basis: "月均金价",
    url: goldUrl,
    read: (b) => table(b, "M", "date", "price").filter((r) => r.date >= "1960"),
  },
];

function fred(code: "DJIA" | "SP500"): Source {
  return {
    id: code,
    code,
    provider: "FRED",
    asset: code === "DJIA" ? "dow" : "sp",
    frequency: "D",
    basis: "S&P DJI 收盘",
    url: "https://fred.stlouisfed.org/graph/fredgraph.csv?id=" + code,
    read: (b) => table(b, "D", "observation_date", code.toLowerCase(), true),
  };
}
export const dailySources: Source[] = [
  fred("DJIA"),
  fred("SP500"),
  {
    id: "GC",
    code: "GC",
    provider: "新浪财经",
    asset: "gold",
    frequency: "D",
    basis: "COMEX 黄金连续期货收盘",
    url: "https://stock.finance.sina.com.cn/futures/api/jsonp.php/var%20_/GlobalFuturesService.getGlobalFuturesDailyKLine?symbol=GC",
    read: (b) => {
      const rows: { date: string; close: string }[] = JSON.parse(
        b.slice(b.indexOf("["), b.lastIndexOf("]") + 1),
      );
      return rows
        .map((r) => ({ date: period(r.date, "D"), value: value(r.close) }))
        .sort((a, b) => a.date.localeCompare(b.date));
    },
  },
];

export const cboe: Source = {
  id: "CBOE",
  provider: "Cboe",
  code: "SPX",
  asset: "sp",
  frequency: "D",
  basis: "标普 500 备用收盘",
  url: "https://cdn.cboe.com/api/global/us_indices/daily_prices/SPX_History.csv",
  read: (b) =>
    table(
      b.replace(/^(\d\d)\/(\d\d)\/(\d{4}),/gm, "$3-$1-$2,"),
      "D",
      "date",
      "spx",
    ).filter((r) => r.date >= "2017-01-01"),
};

// 原站表格按单元格读取。离线时也接受相同来源的年度表文本摘录。
function annual(body: string, stock: boolean) {
  const text = body.replace(/<[^>]+>|&nbsp;/g, " ").replace(/\s+/g, " ");
  const fields = stock
    ? /\b(1\d{3})\s+(?:\|\s+)?(\d{1,3},\d{2})(?=\s|$)/g
    : /\b(1\d{3})\s+\$(\d+\.\d{2})/g;
  const values = new Map<number, number>();
  for (const [, year, price] of text.matchAll(fields)) {
    if (+year < 1792 || +year > 1896) continue;
    const n = Number(price.replace(",", "."));
    if (values.has(+year) && values.get(+year) !== n)
      throw Error("年度报价冲突 " + year);
    values.set(+year, n);
  }
  if (values.size !== 105) throw Error("1792–1896 年表不完整，请检查来源格式");
  return [...values]
    .sort(([a], [b]) => a - b)
    .map(([year, value]) => ({ date: year + "-01-01", value }));
}
export const backcast: Source[] = [
  {
    id: "dow-backcast",
    provider: "Wikipedia DE",
    code: "DJIA backcast",
    asset: "dow",
    frequency: "Y",
    basis: "历史股市回推 · 年末",
    url: "https://de.wikipedia.org/wiki/Dow_Jones_Industrial_Average",
    read: (b) =>
      annual(
        b.split("Jährliche Entwicklung").at(-1)!.split("</table>")[0],
        true,
      ),
  },
  {
    id: "gold-close",
    provider: "OnlyGold",
    code: "Gold close",
    asset: "gold",
    frequency: "Y",
    basis: "年末金价",
    url: "https://onlygold.com/gold-prices/historical-gold-prices/",
    read: (b) => annual(b, false),
  },
];
