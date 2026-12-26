import { lbma, launchOptions } from "./lbma.js";
export { launchOptions };
import { unzipSync } from "fflate";
import { createHash } from "node:crypto";
import { parse } from "csv-parse/sync";
import type { Observation, Series, Frequency } from "@midas/db";
export type Source = Series & {
  retrieve?: () => Promise<string>;
  read: (body: string) => Observation[];
};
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
export function parseLondonArchive(body: string) {
  const csv = body.replace(/,\.(?=\r?$)/gm, ",");
  return table(csv, "D", "date", "goldamgbd228nlbm", true).filter(
    (r) => r.date >= "1968-04-01" && r.date < "1979-10-01",
  );
}

const londonArchive: Source = {
  id: "GOLDAMGBD228NLBM",
  code: "GOLDAMGBD228NLBM",
  asset: "gold",
  provider: "GOLDAM · 存档",
  frequency: "D",
  basis: "伦敦黄金上午定盘（历史存档）",
  url: "https://raw.githubusercontent.com/Jgallo-R/Clase4R4DS/master/GOLDAMGBD228NLBM.csv.txt",
  read: (body) => {
    const rows = parseLondonArchive(body);
    // 1968-04 至 1979-09 的 3000 个工作日已逐日对照另一份存档，修订须先复核。
    if (
      createHash("sha256").update(JSON.stringify(rows)).digest("hex") !==
      "4e53cdcad70a2f54b10c4566ec785758f46423a6f30ef9ff6d9ed3ccc3f6c186"
    )
      throw Error("伦敦金价存档已变更或不完整");
    return rows;
  },
};
function extract(body: string, filename: string, limit: number) {
  if (!body.startsWith("base64:")) throw Error("原始 ZIP 缺失");
  const files = unzipSync(Buffer.from(body.slice(7), "base64"), {
    filter: (entry) =>
      entry.name.split("/").at(-1) === filename && entry.originalSize <= limit,
  });
  const contents = Object.values(files);
  if (contents.length !== 1) throw Error("档案文件数量或大小异常");
  return Buffer.from(contents[0]).toString("utf8");
}
const reopened = (d: string) => d >= "1954-03-22" && d <= "1968-03-14";
const sterling: Source = {
  id: "LONDON_GBP",
  asset: "gold",
  unit: "GBP/oz",
  provider: "O’Connor · Mendeley Data v2",
  code: "ddcsmwkfxw/2",
  frequency: "D",
  basis: "伦敦英镑定盘",
  url: "https://data.mendeley.com/public-api/zip/ddcsmwkfxw/download/2",
  read: (body) => {
    const csv = extract(body, "Gold Price GBP 1919-68.csv", 1000000)
      .replace(/^Date,[£�] Modern/, "Date,gbp")
      .replace(/^,\s*$/gm, "")
      .replace(
        /^(\d{1,2})\/(\d{1,2})\/(\d{4}),/gm,
        (_, month, day, year) =>
          year +
          "-" +
          month.padStart(2, "0") +
          "-" +
          day.padStart(2, "0") +
          ",",
      );
    const selected = csv
      .split(/\r?\n/)
      .filter((line, i) => i === 0 || reopened(line.slice(0, 10)));
    return table(selected.join("\n"), "D", "date", "gbp", true);
  },
};
const bis: Source = {
  id: "BIS_GBP",
  asset: "fx",
  unit: "GBP/USD",
  provider: "BIS",
  code: "D.GB.GBP.A",
  frequency: "D",
  basis: "每美元英镑数",
  url: "https://data.bis.org/static/bulk/WS_XRU_csv_col.zip",
  read: (body) => {
    // 仅解析目标行和日期表头，避免为数千万个空单元格分配对象。
    const csv = extract(body, "WS_XRU_csv_col.csv", 100000000);
    const lines = csv
      .split(/\r?\n/)
      .filter((l, i) => i === 0 || l.startsWith("D,Daily,GB,"));
    const [header, row, ...other]: string[][] = parse(lines.join("\n"), {
      bom: true,
      trim: true,
    });
    if (
      !row ||
      other.length ||
      row[header.indexOf("Series")] !== "D:GB:GBP:A" ||
      row[header.indexOf("UNIT_MULT")] !== "0"
    )
      throw Error("BIS 序列或单位变化");
    return header.flatMap((date, i) =>
      reopened(date) && /^\d{4}-\d\d-\d\d$/.test(date)
        ? [
            {
              date: period(date, "D"),
              value: row[i] === "" || row[i] === "NaN" ? null : value(row[i]),
            },
          ]
        : [],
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
  londonArchive,
  sterling,
  bis,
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
export const commercialHistory: Source = {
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
};
export const dailySources: Source[] = [fred("DJIA"), fred("SP500"), lbma];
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
    ).filter((r) => r.date >= "1975-01-01"),
};
