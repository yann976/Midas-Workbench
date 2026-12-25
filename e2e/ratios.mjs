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
  const url = "http://127.0.0.1:3100";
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
    console.log("last", last);
    assert.equal(last.value, last.numerator / last.denominator);
    assert.equal(
      await page.locator(".metric strong").nth(i).textContent(),
      last.value.toFixed(2),
    );
  }
  await click("全部");
  await click("对数");
  await page.waitForTimeout(300);
  await page.screenshot({ path: ".local/history.png" });
  await click("5 年");
  await click("线性");
  await click("放大道琼斯");
  assert.equal(await page.locator(".chart").count(), 1);
  await click("还原双图");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: ".local/mobile.png", fullPage: true });
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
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
