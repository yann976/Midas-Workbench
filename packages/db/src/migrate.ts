import { readFile } from "node:fs/promises";
import { connect } from "./index.js";

const db = connect(process.env.DATABASE_URL);
try {
  const migrations = await Promise.all(
    ["001", "002"].map((n) =>
      readFile(new URL(`../migrations/${n}.sql`, import.meta.url), "utf8"),
    ),
  );
  await db.$client.begin(async (tx) => {
    for (const ddl of migrations) await tx.unsafe(ddl).simple();
    const read = new URL(process.env.READ_DATABASE_URL!);
    if (read.username !== "midas_reader" || !read.password)
      throw Error("请配置 midas_reader 只读连接");
    if (
      !(await tx`select 1 from pg_roles where rolname='midas_reader'`).length
    ) {
      const [row] =
        await tx`select format('create role midas_reader login password %L',${decodeURIComponent(read.password)}::text) as ddl`;
      await tx.unsafe(row.ddl);
    }
    await tx`grant select on series,providers,datasets,observations,ingestion_runs to midas_reader`;
  });
  console.log("Database ready");
} finally {
  await db.$client.end();
}
