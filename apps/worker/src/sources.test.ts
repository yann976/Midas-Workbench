import { zipSync, strToU8 } from "fflate";
import { it, expect } from "vitest";
import {
  launchOptions,
  parseLondonArchive,
  historySources,
  commercialHistory,
  dailySources,
  cboe,
} from "./sources.js";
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
  const read = commercialHistory.read;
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

it("历史定盘排除后续段，点号为空，归档摘要变化拒绝加载", () => {
  const body =
    "DATE,GOLDAMGBD228NLBM\n1968-04-01,30.50\n1968-04-02,.\n1979-10-01,400";
  expect(parseLondonArchive(body)).toEqual([
    { date: "1968-04-01", value: 30.5 },
    { date: "1968-04-02", value: null },
  ]);
  expect(() => historySources[2].read(body)).toThrow(/存档/);
  expect(() => parseLondonArchive(body.replace("30.50", "x"))).toThrow();
});

it("复市前与停市后的英镑数据不入库，仅使用 BIS 英镑方向与单位", () => {
  const file = (name: string, body: string) =>
    "base64:" +
    Buffer.from(zipSync({ [name]: strToU8(body) })).toString("base64");
  const gold = historySources.find((s) => s.id === "LONDON_GBP")!;
  expect(
    gold.read(
      file(
        "data/Gold Price GBP 1919-68.csv",
        "Date,£ Modern\n3/19/1954,2\n3/22/1954,3\n3/15/1968,4\n,",
      ),
    ),
  ).toEqual([{ date: "1954-03-22", value: 3 }]);
  const rates = historySources.find((s) => s.id === "BIS_GBP")!;
  const data =
    "FREQ,Frequency,REF_AREA,CURRENCY,COLLECTION,UNIT_MULT,Series,1954-03-22,1954-03-23,1968-03-15\nD,Daily,GB,GBP,A,0,D:GB:GBP:A,0.25,NaN,0.3";
  const read = (text: string) => rates.read(file("WS_XRU_csv_col.csv", text));
  expect(read(data)).toEqual([
    { date: "1954-03-22", value: 0.25 },
    { date: "1954-03-23", value: null },
  ]);
  expect(() => read(data.replace(",0,D:", ",1,D:"))).toThrow();
});

it("每日用 LBMA 公开美元上午价，拒绝锁定、非正、重复和摘要不符", () => {
  const source = dailySources.find((s) => s.id === "LBMA_AM")!;
  const q = { d: "2024-01-02", is_cms_locked: 0, v: [2200, 1700, 1999] };
  const read = (rows: unknown[], usd = "2200") =>
    source.read(
      JSON.stringify({
        chart: rows,
        today: { gold: { am: { date: "02/01", usd } } },
      }),
    );
  expect(read([q])).toEqual([{ date: q.d, value: 2200 }]);
  for (const invalid of [
    [{ ...q, is_cms_locked: 1 }],
    [q, q],
    [{ ...q, v: [-1, 2, 3] }],
  ])
    expect(() => read(invalid)).toThrow();
  expect(() => read([q], "1700")).toThrow();
});

it("LBMA 浏览器启动参数支持 Linux 系统 Chromium 路径并兼容默认通道", () => {
  expect(launchOptions({})).toEqual({ channel: "chrome", headless: true });
  expect(launchOptions({ BROWSER_CHANNEL: "msedge" })).toEqual({
    channel: "msedge",
    headless: true,
  });
  expect(
    launchOptions({
      BROWSER_EXECUTABLE_PATH: "/usr/bin/chromium",
      BROWSER_CHANNEL: "chrome",
    }),
  ).toEqual({
    executablePath: "/usr/bin/chromium",
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
});
