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
  await page.goto(url);
  await page.locator(".chart canvas").first().waitFor();
  await page.waitForTimeout(500);
  await page.screenshot({ path: ".local/desktop.png", fullPage: true });
  assert.equal(await page.locator(".kicker,.status,.refresh").count(), 0);
  assert.equal(await page.locator(".sidebar .nav-item").count(), 8);
  assert.equal(
    await page.locator(".sidebar .nav-item.active .nav-name").innerText(),
    "资产大周期",
  );
  const themeBtn = page.getByRole("button", { name: "显示模式", exact: true });
  assert.equal(await themeBtn.count(), 1);
  for (const [id, name] of [
    ["dark", "暗夜终端"],
    ["paper", "暖纸研报"],
    ["amber", "琥珀黑金"],
    ["mono", "黑白红绿"],
  ]) {
    await themeBtn.click();
    await page.getByRole("menuitemradio", { name: new RegExp(name) }).click();
    await page.waitForTimeout(250);
    assert.equal(
      await page.evaluate(() => document.documentElement.dataset.theme),
      id,
    );
    await page.screenshot({ path: ".local/theme-" + id + ".png" });
  }
  await page.reload();
  await page.locator(".chart canvas").first().waitFor();
  assert.equal(
    await page.evaluate(() => document.documentElement.dataset.theme),
    "mono",
  );
  await themeBtn.click();
  await page.getByRole("menuitemradio", { name: /经典浅色/ }).click();
  await page.waitForTimeout(200);
  assert.equal(await page.locator(".chart").count(), 2);
  assert.equal(await page.getByRole("button", { name: "外部参照" }).count(), 0);
  assert.equal(await page.locator("table,footer,.metric,iframe").count(), 0);
  const result = await page.request.get(url + "/api/trpc/ratios.equityGold");
  assert.equal(result.status(), 200);
  const data = (await result.json()).result.data;
  for (const [i, series] of [data.dowGold, data.sp500Gold].entries()) {
    const card = page.locator(".chart").nth(i);
    const choose = (name) =>
      card.getByRole("button", { name, exact: true }).click();
    const last = series.points.findLast((p) => p.value !== null);
    console.log("latest paired date", last.date);
    assert.equal(last.value, last.numerator / last.denominator);
    assert.equal(
      new Set(series.points.map((p) => p.date.slice(0, 7))).size,
      series.points.length,
    );
    assert.equal(series.segments[last.segment].gold, "LBMA_AM");
    await card.scrollIntoViewIfNeeded();
    await card.locator("canvas").waitFor();
    assert.equal(
      (await card.locator("h2").innerText()).trim(),
      i ? "S&P 500 / Gold" : "Dow / Gold",
    );
    assert.deepEqual(await card.locator(".axes button").allInnerTexts(), [
      "对数",
      "线性",
    ]);
    assert.equal(
      await card
        .getByRole("button", { name: "历史事件", exact: true })
        .getAttribute("aria-pressed"),
      "true",
    );
    assert.equal(
      await card
        .getByRole("button", { name: "对数", exact: true })
        .getAttribute("aria-pressed"),
      "true",
    );
    assert.equal(
      await card.locator(".plot").getAttribute("data-guides"),
      i ? "" : "2,20",
    );
    assert.doesNotMatch(await card.innerText(), /月线|月均|年均|回推|期货|oz/);
    await card.getByText(/GoldBroker/).waitFor();
    await card.getByText("LBMA 官方上午定盘", { exact: true }).waitFor();
    if (series.segments[0].fx === "BIS_GBP") {
      assert.equal(i, 0);
      await card.getByText("BIS 同日汇率", { exact: true }).waitFor();
    }
    if (series.segments.some((s) => s.gold === "GOLDAMGBD228NLBM")) {
      await card.getByText("伦敦上午定盘存档", { exact: true }).waitFor();
      assert.equal(
        await card.getByLabel("开始日期").inputValue(),
        series.points[0].date,
      );
      await choose("50 年");
      assert(
        (await card.getByLabel("开始日期").inputValue()) >
          series.points[0].date,
      );
    }
    await choose("1 年");
    await page.waitForTimeout(300);
    const bounds = await card.locator(".canvas").boundingBox();
    await page.mouse.move(
      bounds.x + bounds.width - 72,
      bounds.y + bounds.height / 2,
    );
    const tag = card.locator(".ratio-value");
    await tag.waitFor({ timeout: 5000 });
    assert.equal(
      (await tag.innerText()).replace(/\s+/g, " ").trim(),
      (i ? "S&P 500 / Gold " : "Dow / Gold ") + last.value.toFixed(4),
    );
    assert.equal(
      await card.locator(".plot").getAttribute("data-hover-y"),
      last.value.toFixed(4),
    );
    assert.equal(await card.locator(".cross-y-line").isVisible(), true);
    assert.equal(await card.locator(".cross-y-tag").isVisible(), true);
    assert.equal(
      (await card.locator(".cross-y-tag").innerText()).trim(),
      last.value.toFixed(4),
    );
    await page.screenshot({ path: ".local/month" + i + ".png" });
    await page.mouse.move(0, 0);
    await page.waitForTimeout(100);
    assert.equal(
      await card.locator(".plot").getAttribute("data-hover-y"),
      null,
    );
    assert.equal(await card.locator(".cross-y-line").isVisible(), false);
    assert.equal(await card.locator(".cross-y-tag").isVisible(), false);
    await choose("全部");
  }
  const chart = page.locator(".chart").first();
  await chart.scrollIntoViewIfNeeded();
  const choose = (name) =>
    chart.getByRole("button", { name, exact: true }).click();
  const from = chart.getByLabel("开始日期");
  const to = chart.getByLabel("结束日期");
  const span = async () =>
    Date.parse(await to.inputValue()) - Date.parse(await from.inputValue());
  const initial = await from.inputValue();
  await choose("全部");
  assert.equal(await from.inputValue(), data.dowGold.points[0].date);

  await page.waitForTimeout(300);
  await page.screenshot({ path: ".local/history.png" });
  await choose("最大化道琼斯");
  await page.waitForTimeout(250);
  assert.equal(await page.locator(".chart").count(), 1);
  const maxWidthOpen = (await chart.boundingBox()).width;
  await page.getByRole("button", { name: "收起导航栏", exact: true }).click();
  await page.waitForTimeout(300);
  const maxWidthCollapsed = (await chart.boundingBox()).width;
  assert(maxWidthCollapsed > maxWidthOpen + 120);
  await page.screenshot({ path: ".local/maximized.png" });
  await page.getByRole("button", { name: "展开导航栏", exact: true }).click();
  await page.waitForTimeout(250);
  await choose("还原道琼斯");
  await page.waitForTimeout(200);
  assert.equal(await page.locator(".chart").count(), 2);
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
  await choose("重置区间");
  assert.equal(await from.inputValue(), initial);
  await page.waitForTimeout(300);
  await choose("20 年");
  const recent = await from.inputValue();
  await page.waitForTimeout(300);
  await drag(0.8, 0.62, box.height - 32);
  await page.screenshot({ path: ".local/nav.png" });
  assert((await from.inputValue()) < recent);
  await choose("退出全屏");
  await choose("放大道琼斯");
  await page.waitForTimeout(300);
  await page.keyboard.press("Escape");
  await page.waitForFunction(
    () => !document.fullscreenElement && !document.querySelector(".expanded"),
  );
  const selected = await from.inputValue();
  assert(selected < recent);
  await from.fill("1996-01-01");
  assert.equal(await from.inputValue(), "1996-01-01");
  await choose("1 年");
  await choose("对数");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: ".local/mobile.png", fullPage: true });
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.getByRole("button", { name: "放大标普 500", exact: true }).click();
  await page.waitForTimeout(300);
  assert.equal((await page.locator(".expanded").boundingBox()).width, 390);
  await page.getByRole("button", { name: "退出全屏", exact: true }).click();
  console.log("errors", errors);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
