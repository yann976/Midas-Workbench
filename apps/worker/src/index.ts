import { connect } from "@midas/db";
import { batch } from "./load.js";
import { historySources, dailySources } from "./sources.js";
import { importCsv } from "./csv.js";
import { setTimeout as wait } from "node:timers/promises";
const db = connect(process.env.DATABASE_URL);
try {
  const job = process.argv[2];
  if (job === "history") await batch(db, historySources, "history");
  else if (job === "daily") await batch(db, dailySources, "daily");
  else if (job === "csv")
    console.log(await importCsv(db, process.argv.slice(3)));
  else if (job === "schedule") {
    // 每天 UTC 02:00，避开纽约收盘和供应商入库时段。
    const stop = new AbortController();
    process.once("SIGTERM", () => stop.abort());
    process.once("SIGINT", () => stop.abort());
    const [state] =
      await db.$client`select count(*) as fresh from series where id in ('GC','DJIA','SP500') and last_updated_at > now() - interval '24 hours'`;
    if (Number(state.fresh) < 3)
      await batch(db, dailySources, "daily").catch(console.error);
    while (!stop.signal.aborted) {
      const next = new Date();
      next.setUTCHours(2, 0, 0, 0);
      if (+next <= Date.now()) next.setUTCDate(next.getUTCDate() + 1);
      console.log("Next update", next.toISOString());
      await wait(+next - Date.now(), undefined, { signal: stop.signal }).catch(
        () => {},
      );
      if (!stop.signal.aborted)
        await batch(db, dailySources, "daily").catch(console.error);
    }
  } else throw Error("使用 history、daily、schedule 或 csv");
} finally {
  await db.$client.end();
}
