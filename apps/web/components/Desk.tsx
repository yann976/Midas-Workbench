"use client";
import { useState } from "react";
import {
  BookOpen,
  ChartNoAxesCombined,
  ChevronDown,
  Columns2,
  Database,
  Globe2,
  RefreshCw,
} from "lucide-react";
import type { Overview } from "../server/router";
import Chart from "./Chart";
import Reference from "./Reference";
const views = ["本地图表", "同页对比", "外部参照"];
export default function Desk({
  data,
  selected,
}: {
  data: Overview;
  selected?: string;
}) {
  const [view, setView] = useState(0);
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
            <Chart series={data.dowGold} dow />
            <Chart series={data.sp500Gold} dow={false} />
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
                  启用早期参照时，1792–1896 年采用回推股市年末值和 OnlyGold
                  年末金价，不等同于当时实际发布的道指。历史道指从 1897
                  年起按可用交易日取均值。Shiller 序列始于 1871
                  年，早期并非现代标普
                  500。年均或月均比率采用同周期均值相除，日期以期初标注。2017
                  年起按同日收盘相除，连续期货可能存在换月与现货基差。区间变化取可配对的首末值。oz
                  表示金衡盎司，数值用于相对比较。仅当近期 30 个交易日与 FRED
                  逐日一致时，才用 Cboe 补充 FRED 尚未发布的标普收盘。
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
