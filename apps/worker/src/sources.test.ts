import { it, expect } from "vitest";
import { historySources, dailySources, cboe, backcast } from "./sources.js";
// 保留上游列名与日期结构，用合成价格代替实际行情。
it("读取历史源的发送格式并识别真实频率", () => {
  const [dow, sp, year, month] = historySources;
  expect(
    dow.read("rownames,date,value\n13254,1929-09-03,303.25")[0].value,
  ).toBe(303.25);
  expect(sp.read("Date,SP500,Dividend\n1871-01-01,4.05,0.26")[0].value).toBe(
    4.05,
  );
  const gold =
    "Date,Price\n" +
    Array.from(
      { length: 12 },
      (_, i) => "1959-" + String(i + 1).padStart(2, "0") + ",31.500",
    ).join("\n") +
    "\n1960-01,32.170";
  expect(year.read(gold)).toEqual([{ date: "1959-01-01", value: 31.5 }]);
  expect(month.read(gold)).toEqual([{ date: "1960-01-01", value: 32.17 }]);
});
it("独立解析日频空值与 JSONP，不执行返回的 JS", () => {
  expect(
    dailySources[0].read("observation_date,DJIA\n2017-01-02,")[0].value,
  ).toBeNull();
  expect(
    dailySources[2].read(
      'callback([{"date":"2021-01-01","close":"1234.5"}]);',
    )[0].value,
  ).toBe(1234.5);
});
it("解析年度表并拒绝不完整或冲突的回推值", () => {
  const years = Array.from({ length: 105 }, (_, i) => i + 1792);
  const text = years.map((y) => y + " | 11,35").join("\n");
  expect(
    backcast[0].read(
      "Jährliche Entwicklung<table>" + text + "</table>1792 99,01",
    )[0],
  ).toEqual({ date: "1792-01-01", value: 11.35 });
  expect(
    backcast[1]
      .read(
        years.map((y) => "<tr><td>" + y + "</td><td>$23.52</td></tr>").join(""),
      )
      .at(-1),
  ).toEqual({ date: "1896-01-01", value: 23.52 });
  expect(() => backcast[0].read(text.slice(5))).toThrow(/不完整/);
  expect(() => backcast[0].read(text + "\n1792 12,00")).toThrow(/冲突/);
});
it("Cboe 按美式日期读取且仅保留日频段", () => {
  expect(cboe.read("DATE,SPX\n12/31/2016,300\n01/12/2025,345.62")).toEqual([
    { date: "2025-01-12", value: 345.62 },
  ]);
});
