import { it, expect } from "vitest";
import { historySources, dailySources, cboe } from "./sources.js";
// 保留上游列名与日期结构，用合成价格代替实际行情。
it("读取历史源的发送格式并识别真实频率", () => {
  const [dow, london] = historySources;
  expect(dow.read("rownames,date,value\n3,1998-01-05,303.25")[0].value).toBe(
    303.25,
  );
  expect(london.read("DATE,XUDLGPD\r\n31 Oct 1979,321.5\r\n")).toEqual([
    { date: "1979-10-31", value: 321.5 },
  ]);
});
it("只接受 XAU 美元现货，拒绝无效价格与重复日期", () => {
  const read = dailySources[2].read;
  const item = { date: "2024-02-29", close: 2500, weight_unit: "oz" };
  const json = JSON.stringify({
    metal: "XAU",
    currency: "USD",
    weight_unit: "oz",
    _embedded: { items: [item] },
  });
  expect(read(json)).toEqual([{ date: item.date, value: 2500 }]);
  for (const bad of [
    json.replace("XAU", "GC"),
    json.replace("USD", "EUR"),
    json.replace("2500", "0"),
    json.replace("oz", "kg"),
    json.replace("]", " ," + JSON.stringify(item) + "]"),
  ])
    expect(() => read(bad)).toThrow();
});
it("保留 FRED 空值和 Cboe 历史交易日", () => {
  expect(
    dailySources[0].read("observation_date,DJIA\n2017-01-02,")[0].value,
  ).toBeNull();
  expect(cboe.read("DATE,SPX\n12/30/2016,300\n01/12/2025,345.62")).toEqual([
    { date: "2016-12-30", value: 300 },
    { date: "2025-01-12", value: 345.62 },
  ]);
});
