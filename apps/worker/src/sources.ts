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

const london: Source = {
  id: "XUDLGPD",
  code: "XUDLGPD",
  asset: "gold",
  provider: "Bank of England",
  frequency: "D",
  basis: "伦敦黄金美元价",
  url: "https://www.bankofengland.co.uk/boeapps/database/_iadb-fromshowcolumns.asp?csv.x=yes&Datefrom=01/Jan/1975&Dateto=31/May/2017&SeriesCodes=XUDLGPD&CSVF=TN&UsingCodes=Y&VPD=Y&VFD=N",
  read: (body) => {
    const months = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
    const csv = body.replace(
      /^(\d{1,2}) ([A-Za-z]{3}) (\d{4}),/gm,
      (_, day, month, year) =>
        [
          year,
          String(months.indexOf(month) + 1).padStart(2, "0"),
          day.padStart(2, "0"),
        ].join("-") + ",",
    );
    return table(csv, "D", "date", "xudlgpd", true).filter(
      (r) => r.date >= "1979-10-01" && r.date < "2017-06-01",
    );
  },
};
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
  london,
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
    id: "XAU",
    code: "XAU/USD",
    asset: "gold",
    provider: "GoldBroker",
    frequency: "D",
    basis: "美元现货黄金收盘",
    url: "https://goldbroker.com/_api/market-data/historical-spot-prices?metal=XAU&currency=USD&weight_unit=oz&include_fallback=false",
    read: (body) => {
      const data = JSON.parse(body);
      if (
        data.metal !== "XAU" ||
        data.currency !== "USD" ||
        data.weight_unit !== "oz" ||
        !Array.isArray(data._embedded?.items)
      )
        throw Error("现货黄金来源格式或口径变化");
      const seen = new Set<string>();
      return data._embedded.items
        .map((item: { date: string; close: number; weight_unit: string }) => {
          const date = period(item.date, "D");
          if (
            item.weight_unit !== "oz" ||
            !Number.isFinite(item.close) ||
            item.close <= 0 ||
            seen.has(date)
          )
            throw Error("现货黄金价格异常或日期重复 " + date);
          seen.add(date);
          return { date, value: item.close };
        })
        .filter((r: Observation) => r.date >= "2017-06-01")
        .sort((a: Observation, b: Observation) => a.date.localeCompare(b.date));
    },
  },
];
export const cboe: Source = {
  id: "CBOE",
  provider: "Cboe",
  code: "SPX",
  asset: "sp",
  frequency: "D",
  basis: "标普 500 收盘",
  url: "https://cdn.cboe.com/api/global/us_indices/daily_prices/SPX_History.csv",
  read: (b) =>
    table(
      b.replace(/^(\d\d)\/(\d\d)\/(\d{4}),/gm, "$3-$1-$2,"),
      "D",
      "date",
      "spx",
    ).filter((r) => r.date >= "1979-10-01"),
};
