import { expect, it, afterAll } from "vitest";
import { queries, reader } from "./router";
afterAll(() => reader.$client.end());
it("只读账户没有写权限，响应包括两条序列、来源、交接日与更新状态", async () => {
  const [role] =
    await reader.$client`select current_user as name,has_table_privilege('observations','INSERT,UPDATE,DELETE') as writable`;
  expect(role).toMatchObject({ name: "midas_reader", writable: false });
  const r = await queries.ratios.equityGold();
  for (const chart of [r.dowGold, r.sp500Gold]) {
    expect(chart.segments.every((s) => s.freq === "M")).toBe(true);
    expect(chart.segments.slice(0, 3).map((s) => s.gold)).toEqual([
      "XUDLGPD",
      "XUDLGPD",
      "XAU",
    ]);
    expect(new Set(chart.points.map((p) => p.date.slice(0, 7))).size).toBe(
      chart.points.length,
    );
  }
  expect(r).toHaveProperty("lastUpdatedAt");
  expect(r).toHaveProperty("failed");
  expect(r).toHaveProperty("sources");
}, 15000);
