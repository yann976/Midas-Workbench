import { connect } from "@midas/db";
import { batch, missingHistory } from "./load.js";
import {
  commercialHistory,
  historySources,
  dailySources,
  cboe,
} from "./sources.js";
import { importCsv } from "./csv.js";
import { setTimeout as wait } from "node:timers/promises";
const db = connect(process.env.DATABASE_URL);
const allHistory = [...historySources, commercialHistory, cboe];
async function daily() {
  await batch(db, dailySources, "daily");
  await batch(db, [cboe], "daily").catch(console.error);
}
try {
  const job = process.argv[2];
  if (job === "history") await batch(db, allHistory, "history");
  else if (job === "lbma")
    await batch(
      db,
      dailySources.filter((s) => s.id === "LBMA_AM"),
      "daily",
    );
  else if (job === "verify") await batch(db, [cboe], "daily");
  else if (job === "daily") await daily();
  else if (job === "csv")
    console.log(await importCsv(db, process.argv.slice(3)));
  else if (job === "schedule") {
    // 每天 UTC 02:00，避开纽约收盘和供应商入库时段。
    const stop = new AbortController();
    process.once("SIGTERM", () => stop.abort());
    process.once("SIGINT", () => stop.abort());
    const missing = await missingHistory(db, allHistory);
    if (missing.length && !stop.signal.aborted) {
      console.log(
        "Backfilling missing history:",
        missing.map((s) => s.id).join(", "),
      );
      await batch(db, missing, "history").catch(console.error);
    }
    const [state] =
      await db.$client`select count(*) as fresh from series where id in ('LBMA_AM','DJIA','SP500') and last_updated_at > now() - interval '24 hours'`;
    if (Number(state.fresh) < 3 && !stop.signal.aborted)
      await daily().catch(console.error);
    while (!stop.signal.aborted) {
      const next = new Date();
      next.setUTCHours(2, 0, 0, 0);
      if (+next <= Date.now()) next.setUTCDate(next.getUTCDate() + 1);
      console.log("Next update", next.toISOString());
      await wait(+next - Date.now(), undefined, { signal: stop.signal }).catch(
        () => {},
      );
      if (!stop.signal.aborted) await daily().catch(console.error);
    }
  } else throw Error("使用 history、daily、lbma、verify、schedule 或 csv");
} finally {
  await db.$client.end();
}
