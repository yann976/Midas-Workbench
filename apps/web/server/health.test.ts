import { afterAll, expect, it, vi } from "vitest";
import { closeHealthPool, healthResponse, readyResponse } from "./health";
import { GET as getHealth } from "../app/health/route";
import { GET as getReady } from "../app/ready/route";

afterAll(() => closeHealthPool());

it("/health 返回 200 且不缓存", async () => {
  const res = getHealth();
  expect(res.status).toBe(200);
  expect(res.headers.get("cache-control")).toBe("no-store");
  expect(await res.json()).toMatchObject({ status: "ok" });
  expect(healthResponse().status).toBe(200);
});

it("/ready 在只读库正常时返回 200", async () => {
  const res = await getReady();
  expect(res.status).toBe(200);
  expect(res.headers.get("cache-control")).toBe("no-store");
  expect(await res.json()).toMatchObject({ status: "ready", database: "ok" });
});

it("/ready 在数据库异常时返回 503 且不泄露连接凭据", async () => {
  const spy = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    const res = await readyResponse(async () => {
      throw Error(
        "connect ECONNREFUSED postgres://midas_reader:super-secret@127.0.0.1:55432/postgres",
      );
    });
    expect(res.status).toBe(503);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const text = await res.text();
    expect(text).not.toContain("super-secret");
    expect(text).not.toContain("postgres://");
    expect(JSON.parse(text)).toMatchObject({
      status: "not_ready",
      database: "error",
    });
  } finally {
    spy.mockRestore();
  }
});
