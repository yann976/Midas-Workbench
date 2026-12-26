import { readFile } from "node:fs/promises";
import { type DB } from "@midas/db";
import { load } from "./load.js";
import { table, type Source } from "./sources.js";
export function localSeries([asset, frequency, unit, label]: string[]): Source {
  if (asset !== "gold" && asset !== "dow" && asset !== "sp")
    throw Error("资产必须为 dow、sp 或 gold");
  if (frequency !== "Y" && frequency !== "M" && frequency !== "D")
    throw Error("频率必须为 Y、M 或 D");
  if (
    unit !== (asset === "gold" ? "USD/oz" : "points") ||
    !label?.trim() ||
    label.length > 80
  )
    throw Error("请提供正确单位和来源标签");
  return {
    id: ["csv", asset, frequency, label].join("/"),
    provider: "local_csv",
    asset,
    frequency,
    code: label,
    url: "local_csv",
    basis: label,
    read: (body) => table(body, frequency, "date", ""),
  };
}
export function importCsv(db: DB, [file, ...params]: string[]) {
  return load(db, localSeries(params), "csv", () => readFile(file, "utf8"));
}
