import { expect, it, afterAll } from "vitest";
import { queries, reader } from "./router";
afterAll(() => reader.$client.end());
it("只读账户没有写权限，响应包括两条序列、来源、交接日与更新状态", async () => {
  const [role] =
    await reader.$client`select current_user as name,has_table_privilege('observations','INSERT,UPDATE,DELETE') as writable`;
  expect(role).toMatchObject({ name: "midas_reader", writable: false });
  const r = await queries.ratios.equityGold();
  for (const chart of [r.dowGold, r.sp500Gold]) {
    expect(
      chart.segments
        .filter((s) => s.freq !== "Y")
        .slice(0, 2)
        .map((s) => s.from),
    ).toEqual(["1960-01-01", "2017-01-01"]);
    expect(Array.isArray(chart.points)).toBe(true);
  }
  expect(r).toHaveProperty("lastUpdatedAt");
  expect(r).toHaveProperty("failed");
  expect(r).toHaveProperty("sources");
}, 15000);
