import { it, expect } from "vitest";
import { localSeries } from "./csv.js";
const src = localSeries(["dow", "D", "points", "sample"]);
it("解析带说明行的 Macrotrends 格式与千分符", () => {
  expect(
    src.read(
      'Macrotrends Data Export\nDate, Open, Close\n2022-01-02,1,"33,000.50"',
    ),
  ).toEqual([{ date: "2022-01-02", value: 33000.5 }]);
  expect(src.provider).toBe("local_csv");
});
it.each(["2021-02-29,3", "2020-03-02,", "2020-04-06,abc"])(
  "拒绝异常行 %s",
  (line) => {
    expect(() => src.read("Date,Value\n2020-01-01,3\n" + line)).toThrow(
      "第 3 行",
    );
  },
);
