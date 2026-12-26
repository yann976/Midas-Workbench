"use client";
import { useState } from "react";
import {
  ChartNoAxesCombined,
  ChartLine,
  Globe2,
  RefreshCw,
} from "lucide-react";
import type { Overview } from "../server/router";
import Chart from "./Chart";
import Reference from "./Reference";
const views = ["道指 / 黄金", "标普 / 黄金", "外部参照"];
export default function Desk({
  data,
  selected,
}: {
  data: Overview;
  selected?: string;
}) {
  const [view, setView] = useState(0);
  const imported = data.sources.filter(
    (s) =>
      s.provider === "local_csv" && s.last_updated_at && s.frequency === "D",
  );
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
          </div>
          <div className="switch tabs">
            {[ChartNoAxesCombined, ChartLine, Globe2].map((Icon, i) => (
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
                使用同日原始报价
              </label>
            )}
            <Chart
              key={view}
              series={view === 0 ? data.dowGold : data.sp500Gold}
              dow={view === 0}
            />
          </>
        )}
        {view === 2 && <Reference />}
      </main>
    </>
  );
}
