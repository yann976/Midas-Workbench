"use client";
import { useState, useCallback } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  ChartNoAxesCombined,
  ChevronDown,
  Columns2,
  Database,
  Globe2,
  Info,
  Maximize2,
  Minimize2,
  RefreshCw,
} from "lucide-react";
import type { Overview } from "../server/router";
import type { ChartData } from "@midas/shared";
import Plot from "./Plot";
import Reference from "./Reference";

const ranges = [
  ["1 年", 1],
  ["5 年", 5],
  ["10 年", 10],
  ["20 年", 20],
  ["50 年", 50],
  ["全部", 0],
] as const;
const views = ["本地图表", "同页对比", "外部参照"];
const fmt = (v: number) =>
  v.toLocaleString("en-US", {
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
  });
const iso = (v: number) => new Date(v).toISOString().slice(0, 10);
function Card({
  chart,
  dow,
  log,
  range,
  zoom,
  expand,
  expanded,
}: {
  chart: ChartData;
  dow: boolean;
  log: boolean;
  range: number[];
  zoom: (r: number[]) => void;
  expand: () => void;
  expanded: boolean;
}) {
  const color = dow ? "#007f76" : "#c18121";
  const valid = chart.points.filter(
    (p) =>
      p.value !== null &&
      Date.parse(p.date) >= range[0] &&
      Date.parse(p.date) <= range[1],
  );
  const last = valid.at(-1),
    first = valid[0],
    change =
      last && first && first.value
        ? (last.value! / first.value - 1) * 100
        : null;
  const code = dow ? "DJIA" : "S&P 500",
    name = dow ? "道琼斯" : "标普 500";
  const period = last ? chart.segments[last.segment].freq : "D";
  const date = last?.date.slice(
    0,
    period === "D" ? 10 : period === "Y" ? 4 : 7,
  );
  const daily = period === "D";
  const importedGold =
    last && chart.segments[last.segment].gold.startsWith("csv/");
  const gaps = chart.points.filter(
    (p) =>
      p.value === null &&
      Date.parse(p.date) >= range[0] &&
      Date.parse(p.date) <= range[1],
  ).length;
  return (
    <article className="chart">
      <div className="row">
        <h2>
          <span className="bar" style={{ background: color }} />
          {name} / 黄金
        </h2>
        <button
          title={expanded ? "还原双图" : "放大图表"}
          aria-label={expanded ? "还原双图" : "放大" + name}
          onClick={expand}
        >
          {expanded ? <Minimize2 /> : <Maximize2 />}
        </button>
      </div>
      <div className="metric">
        <strong>{last ? last.value!.toFixed(2) : "—"}</strong>
        <span>oz</span>
        {change !== null && valid.length > 1 && (
          <span className={change >= 0 ? "gain" : "loss"}>
            {change >= 0 ? <ArrowUpRight /> : <ArrowDownRight />}
            {Math.abs(change).toFixed(2)}%
          </span>
        )}
        {change !== null && valid.length > 1 && <small>区间变化</small>}
      </div>
      <div className="meta">
        {date ?? "暂无配对数据"}{" "}
        {last && (daily ? " · 日收盘" : period === "M" ? " · 月均" : " · 年均")}{" "}
        {last && date! < iso(range[1]) && daily && " · 最近可比日"}
      </div>
      {last ? (
        <Plot
          series={chart}
          log={log}
          color={color}
          range={range}
          zoom={zoom}
        />
      ) : (
        <div className="fallback">
          此区间没有可配对的股指和金价，请更换区间或检查采集状态。
        </div>
      )}
      <footer>
        <div>
          {code}
          <b>{last ? fmt(last.numerator!) : "—"} 点</b>
        </div>
        <div>
          黄金{importedGold ? " (CSV)" : daily ? "期货" : ""}
          <b>{last ? "$" + fmt(last.denominator!) + " / oz" : "—"}</b>
        </div>
        <div title="单边休市或缺失时不补值">
          缺失观测<b>{gaps} 期</b>
        </div>
      </footer>
    </article>
  );
}

export default function Desk({
  data,
  selected,
}: {
  data: Overview;
  selected?: string;
}) {
  const [view, setView] = useState(0),
    [years, setYears] = useState<number>(20),
    [log, setLog] = useState(false);
  const [single, setSingle] = useState(""),
    [custom, setCustom] = useState<number[] | null>(null);
  const zoom = useCallback((r: number[]) => setCustom(r), []);
  const all = [data.dowGold, data.sp500Gold];
  const end = Math.max(
    ...all.map((c) => Date.parse(c.points.at(-1)?.date ?? "1970-01-01")),
  );
  const start = new Date(end);
  start.setUTCFullYear(start.getUTCFullYear() - years);
  const range = custom ?? [years ? +start : Date.UTC(1871, 0, 1), end];
  const imported = data.sources.filter(
    (s) => s.provider === "local_csv" && s.last_updated_at,
  );
  const time = data.lastUpdatedAt
    ? new Date(data.lastUpdatedAt)
        .toLocaleString("sv-SE", { timeZone: "Asia/Shanghai" })
        .slice(0, 16)
    : "—";
  const delayed = data.failed.length > 0;
  return (
    <>
      <header>
        <div className="wrap row">
          <div className="brand">
            <svg viewBox="0 0 40 32" width="36" height="32" aria-hidden>
              <path
                fill="#be8731"
                d="M0 28 10 4h6l-5 12-5 12zm10 0L20 4h6L16 28zm10 0L30 4h5l5 24h-7l-2.5-13L26 28z"
              />
            </svg>
            MIDAS
          </div>
          <span className="brandtext">金融工作台</span>
          <span className="grow" />
          <span className="status">
            <i className={delayed ? "warn" : ""} />
            {delayed ? "采集异常" : "本地数据库"}
          </span>
          <button
            className="refresh"
            onClick={() => window.location.reload()}
            title="重新读取本地数据库"
          >
            <RefreshCw />
            刷新
          </button>
        </div>
      </header>
      <main className="wrap">
        <div className="heading row">
          <div>
            <div className="kicker">MARKET RATIOS</div>
            <h1>股市 / 黄金比率</h1>
            <p>用黄金衡量美股指数，观察长期相对强弱。</p>
          </div>
          <div className="switch tabs">
            {[ChartNoAxesCombined, Columns2, Globe2].map((Icon, i) => (
              <button
                key={i}
                aria-pressed={view === i}
                onClick={() => setView(i)}
              >
                <Icon />
                {views[i]}
              </button>
            ))}
          </div>
        </div>
        {delayed && (
          <p className="notice" role="alert">
            数据更新延迟 · {data.failed.join("、")}{" "}
            尚未成功采集。仍显示本地已有观测。
          </p>
        )}
        {view !== 2 && (
          <>
            <div className="controls row">
              <div className="ranges">
                {ranges.map(([text, y]) => (
                  <button
                    key={y}
                    aria-pressed={!custom && years === y}
                    onClick={() => {
                      setCustom(null);
                      setYears(y);
                    }}
                  >
                    {text}
                  </button>
                ))}
              </div>
              <span className="dates">
                <CalendarDays />
                {iso(range[0])} — {iso(range[1])}
              </span>
              <div className="switch axes">
                {["线性", "对数"].map((v, i) => (
                  <button
                    key={v}
                    aria-pressed={log === !!i}
                    onClick={() => setLog(!!i)}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>
            {imported.length > 0 && (
              <label>
                历史来源{" "}
                <select
                  value={selected ?? ""}
                  onChange={(e) =>
                    (window.location.search = e.target.value
                      ? "?csv=" + encodeURIComponent(e.target.value)
                      : "")
                  }
                >
                  <option value="">公开序列</option>
                  {imported.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code} · {s.asset} / {s.frequency}
                    </option>
                  ))}
                </select>{" "}
                仅替换相同频率段
              </label>
            )}
            <div className={"pair " + (single ? "single" : "")}>
              {all.map(
                (c, i) =>
                  (!single || single === String(i)) && (
                    <Card
                      key={i}
                      dow={i === 0}
                      chart={c}
                      log={log}
                      range={range}
                      zoom={zoom}
                      expanded={!!single}
                      expand={() => setSingle(single ? "" : String(i))}
                    />
                  ),
              )}
            </div>
            <div className="note">
              <Info />
              指数点位 ÷ 每金衡盎司美元金价。悬停查看原值，按住 Ctrl
              滚轮缩放。缺失日期保留断线。
            </div>
            <section className="sources">
              <div className="row">
                <h2>
                  <Database />
                  数据来源与口径
                </h2>
                <span className="meta">最近入库 {time} 北京时间</span>
              </div>
              <div className="eras">
                {[
                  [
                    "道指 1897 起 · 标普 1871 起",
                    "年均",
                    "历史道指、Shiller 标普前身序列",
                    "Green 年均金价",
                  ],
                  [
                    "1960 — 2016",
                    "月均",
                    "stevedata 道指、Shiller 标普",
                    "世界银行月均金价",
                  ],
                  [
                    "2017 至今",
                    "日频",
                    "FRED 道指与标普 500",
                    "新浪 GC 黄金连续期货",
                  ],
                ].map(([date, f, s, g]) => (
                  <div key={f}>
                    <b>{date}</b>
                    <em>{f}</em>
                    <p>
                      {s}
                      <br />
                      {g}
                    </p>
                  </div>
                ))}
              </div>
              <details>
                <summary>
                  <BookOpen />
                  计算说明与原始序列
                  <ChevronDown />
                </summary>
                <p>
                  历史道指从 1897 年起按可用交易日取均值。Shiller 序列始于 1871
                  年，早期并非现代标普
                  500。年均或月均比率采用同周期均值相除，日期以期初标注。2017
                  年起按同日收盘相除，连续期货可能存在换月与现货基差。区间变化取可配对的首末值。oz
                  表示金衡盎司，数值用于相对比较。
                </p>
                {selected && (
                  <p>
                    当前选用 {selected}
                    ，所选频率的整段使用本地导入值，缺口不回填。
                  </p>
                )}
                <div className="table">
                  <table>
                    <thead>
                      <tr>
                        {[
                          "来源",
                          "序列",
                          "口径",
                          "原始覆盖期",
                          "采集状态",
                          "入库时间 (UTC)",
                        ].map((s) => (
                          <th key={s}>{s}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {data.sources.map((s) => (
                        <tr key={s.id}>
                          <td>
                            {s.source_url.startsWith("https://") ? (
                              <a
                                href={s.source_url}
                                target="_blank"
                                rel="noreferrer"
                              >
                                {s.provider}
                              </a>
                            ) : (
                              s.provider
                            )}
                          </td>
                          <td>{s.code}</td>
                          <td>{s.basis}</td>
                          <td>
                            {s.first_period} 至 {s.last_period}
                          </td>
                          <td>{s.status === "ok" ? "正常" : "未更新"}</td>
                          <td>
                            {s.last_updated_at
                              ? new Date(s.last_updated_at)
                                  .toISOString()
                                  .slice(0, 16)
                                  .replace("T", " ")
                              : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            </section>
          </>
        )}
        {view !== 0 && <Reference />}
      </main>
    </>
  );
}
