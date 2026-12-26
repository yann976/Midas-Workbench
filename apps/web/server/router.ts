import { initTRPC } from "@trpc/server";
import {
  connect,
  history,
  type DB,
  type Frequency,
  type Asset,
} from "@midas/db";
import { monthEnds, verifiedTail, type Segment } from "@midas/shared";

export type Metadata = {
  id: string;
  provider: string;
  code: string;
  asset: Asset;
  frequency: Frequency;
  unit: string;
  basis: string;
  source_url: string;
  first_period: string;
  last_period: string;
  last_updated_at: string | null;
  status: string;
};
export const reader = connect(process.env.READ_DATABASE_URL);
const t = initTRPC.context<{ db: DB }>().create();

async function read(db: DB, csv?: string) {
  const sources = Array.from(
    await db.$client<Metadata[]>`
 select s.id,d.provider,s.code,s.asset,s.frequency,s.unit,s.basis,s.source_url,
 s.first_period::text,s.last_period::text,s.last_updated_at::text,
 (select status from ingestion_runs where series_id=s.id and job<>'test' and status<>'running' order by id desc limit 1) as status
 from series s join datasets d on d.id=s.dataset_id
 where exists(select 1 from ingestion_runs where series_id=s.id and job<>'test')
 order by s.id`,
  );
  const custom = sources.find(
    (s) =>
      s.id === csv &&
      s.provider === "local_csv" &&
      s.last_updated_at &&
      s.frequency === "D",
  );
  const segments = (dow: boolean): Segment[] => {
    const stock = dow ? "DJIA" : "SP500";
    const list: Segment[] = [
      {
        from: "1979-10-01",
        stock: dow ? "stevedata" : "CBOE",
        gold: "XUDLGPD",
        freq: "M",
        basis: "伦敦金价",
      },
      {
        from: "2017-01-01",
        stock,
        gold: "XUDLGPD",
        freq: "M",
        basis: "伦敦金价",
      },
      {
        from: "2017-06-01",
        stock,
        gold: "XAU",
        freq: "M",
        basis: "现货黄金收盘",
      },
    ];
    for (const s of list) {
      if (!custom) continue;
      if (custom.asset === "gold") {
        s.gold = custom.id;
        s.basis = custom.basis;
      }
      if (custom.asset === (dow ? "dow" : "sp")) {
        s.stock = custom.id;
        s.monthlyStock = false;
      }
    }
    return list;
  };
  const dow = segments(true),
    sp = segments(false);
  const ids = [...new Set([...dow, ...sp].flatMap((s) => [s.stock, s.gold]))];
  const rows = await history(db, ids);
  const extra =
    custom || !sources.some((s) => s.id === "CBOE" && s.status === "ok")
      ? []
      : verifiedTail(rows);
  if (extra.length) {
    sp.push({
      from: extra[0].date,
      stock: "CBOE",
      gold: "XAU",
      freq: "M",
      basis: "Cboe 补充日收盘",
    });
  }
  const active = sources.filter((s) => ids.includes(s.id));
  const lastUpdatedAt =
    active
      .map((s) => s.last_updated_at)
      .filter((time): time is string => !!time)
      .sort()
      .at(-1) ?? null;
  const failed = ids.filter(
    (id) => !active.some((s) => s.id === id && s.status === "ok"),
  );
  return {
    dowGold: monthEnds(rows, dow),
    sp500Gold: monthEnds(
      [
        ...rows.filter((r) => r.id !== "CBOE" || r.date < "2017-01-01"),
        ...extra,
      ],
      sp,
    ),
    lastUpdatedAt,
    failed,
    sources: sources.filter(
      (s) => ids.includes(s.id) || s.provider === "local_csv",
    ),
  };
}
export const router = t.router({
  ratios: t.router({
    equityGold: t.procedure
      .input((v: unknown) => (typeof v === "string" ? v : undefined))
      .query(({ ctx, input }) => read(ctx.db, input)),
  }),
});
export const queries = router.createCaller({ db: reader });
export type Overview = Awaited<ReturnType<typeof read>>;
