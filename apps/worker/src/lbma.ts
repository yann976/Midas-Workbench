import { chromium } from "playwright-core";
import type { Source } from "./sources.js";
import { period } from "./sources.js";

// 与普通访客相同，只读取公开页面本身加载的图表及当天报价。
const pageUrl =
  "https://www.lbma.org.uk/prices-and-data/lbma-precious-metal-prices";

export function launchOptions(env: NodeJS.ProcessEnv = process.env) {
  const executablePath = env.BROWSER_EXECUTABLE_PATH?.trim();
  if (executablePath) {
    return {
      executablePath,
      headless: true,
      args: ["--no-sandbox", "--disable-dev-shm-usage"],
    };
  }
  return {
    channel: env.BROWSER_CHANNEL || "chrome",
    headless: true,
  };
}

async function publicPrices() {
  const browser = await chromium.launch(launchOptions());
  try {
    const page = await browser.newPage();
    const [chart, today] = await Promise.all([
      page.waitForResponse(
        "https://prices.lbma.org.uk/json/limited/gold_am.json",
      ),
      page.waitForResponse("https://prices.lbma.org.uk/json/today.json"),
      page.goto(pageUrl, { waitUntil: "domcontentloaded" }),
    ]);
    if (!chart.ok() || !today.ok()) throw Error("LBMA 公开图表暂不可用");
    return `{"chart":${await chart.text()},"today":${await today.text()}}`;
  } finally {
    await browser.close();
  }
}
export const lbma: Source = {
  id: "LBMA_AM",
  code: "GOLD_AM_USD",
  provider: "LBMA",
  asset: "gold",
  frequency: "D",
  basis: "伦敦黄金美元上午定盘",
  url: pageUrl,
  retrieve: publicPrices,
  read(body) {
    const { chart, today } = JSON.parse(body);
    if (!Array.isArray(chart) || !chart.length) throw Error("LBMA 报价缺失");
    const seen = new Set<string>();
    const rows = chart
      .map((r) => {
        const date = period(r.d, "D");
        const price = r.v?.[0];
        if (
          r.is_cms_locked !== 0 ||
          !Array.isArray(r.v) ||
          !Number.isFinite(price) ||
          price <= 0 ||
          seen.has(date)
        )
          throw Error("LBMA 定盘记录无效");
        seen.add(date);
        return { date, value: Number(price) };
      })
      .sort((a, b) => a.date.localeCompare(b.date));
    const last = rows.at(-1)!;
    const am = today?.gold?.am;
    if (
      am?.date !== last.date.slice(8) + "/" + last.date.slice(5, 7) ||
      Number(am.usd) !== last.value
    )
      throw Error("LBMA 上午价与官方当日摘要不一致");
    return rows;
  },
};
