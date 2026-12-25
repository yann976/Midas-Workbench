import { it, expect } from "vitest";
import { historySources, dailySources } from "./sources.js";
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
