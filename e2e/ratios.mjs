import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
await mkdir(".local", { recursive: true });
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
});
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1040 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  const url = process.env.MIDAS_URL ?? "http://127.0.0.1:3100";
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.goto(url);
  await page.locator(".chart canvas").nth(1).waitFor();
  await page.waitForTimeout(500);
  await page.screenshot({ path: ".local/desktop.png", fullPage: true });
  const result = await page.request.get(url + "/api/trpc/ratios.equityGold");
  assert.equal(result.status(), 200);
  const data = (await result.json()).result.data;
  for (const [i, series] of [data.dowGold, data.sp500Gold].entries()) {
    const last = series.points.findLast((p) => p.value !== null);
    console.log("latest paired date", last.date);
    assert.equal(last.value, last.numerator / last.denominator);
    assert.equal(
      (await page.locator(".metric strong").nth(i).textContent())
        .trim()
        .split(" ")[0],
      last.value.toFixed(2),
    );
  }
  const chart = page.locator(".chart").first();
  const choose = (name) =>
    chart.getByRole("button", { name, exact: true }).click();
  const from = chart.getByLabel("开始日期");
  const to = chart.getByLabel("结束日期");
  const span = async () =>
    Date.parse(await to.inputValue()) - Date.parse(await from.inputValue());
  const initial = await from.inputValue();
  await choose("全部");
  assert.equal(await from.inputValue(), data.dowGold.points[0].date);
  if (data.dowGold.segments[0].stock === "dow-backcast") {
    assert.equal((await from.inputValue()).slice(0, 4), "1792");
    await chart.getByText(/1897 年前为回推参照/).waitFor();
  }
  await page.waitForTimeout(300);
  await page.screenshot({ path: ".local/history.png" });
  await choose("5 年");
  await choose("线性");
  await choose("历史事件");
  await choose("放大道琼斯");
  await page.waitForTimeout(350);
  assert.equal((await chart.boundingBox()).width, 1440);
  const total = await span();
  await choose("放大时间范围");
  assert((await span()) < total);
  await choose("缩小时间范围");
  await choose("5 年");
  const box = await chart.locator(".canvas").boundingBox();
  const drag = async (x, x2, y) => {
    await page.mouse.move(box.x + box.width * x, box.y + y);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * x2, box.y + y, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(350);
  };
  await drag(0.25, 0.7, box.height / 2);
  const narrow = await span();
  assert(narrow < total * 0.55 && narrow > total * 0.4);
  await page.mouse.wheel(0, -120);
  await page.waitForTimeout(400);
  assert((await span()) < narrow);
  await choose("重置百年区间");
  assert.equal(await from.inputValue(), initial);
  await page.waitForTimeout(300);
  await drag(0.8, 0.62, box.height - 32);
  await page.screenshot({ path: ".local/nav.png" });
  assert((await from.inputValue()) < initial);
  await choose("退出全屏");
  await choose("放大道琼斯");
  await page.waitForTimeout(300);
  await page.keyboard.press("Escape");
  await page.waitForFunction(
    () => !document.fullscreenElement && !document.querySelector(".expanded"),
  );
  const selected = await from.inputValue();
  assert(selected < initial);
  await from.fill("1961-01-01");
  assert.equal(await from.inputValue(), "1961-01-01");
  await choose("1 年");
  await choose("对数");
  await chart.locator("summary").click();
  await chart.locator("tbody tr").first().waitFor();
  await page.screenshot({ path: ".local/year.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: ".local/mobile.png", fullPage: true });
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await click("放大标普 500");
  await page.waitForTimeout(300);
  assert.equal((await page.locator(".expanded").boundingBox()).width, 390);
  await click("退出全屏");
  await page.context().setOffline(true);
  await click("同页对比");
  await page.getByText(/外部图表暂不可用/).waitFor();
  assert.equal(await page.locator(".chart canvas").count(), 2);
  await click("外部参照");
  assert.equal(await page.locator(".chart").count(), 0);
  await click("本地图表");
  await page.context().setOffline(false);
  console.log("errors", errors);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
