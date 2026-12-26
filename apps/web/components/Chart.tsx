"use client";
import { useState, useRef, useEffect, useCallback } from "react";
import {
  Maximize2,
  Minimize2,
  Plus,
  Minus,
  RotateCcw,
  Flag,
} from "lucide-react";
import type { ChartData } from "@midas/shared";
import Plot, { type WindowRange } from "./Plot";

const years = [1, 3, 5, 10, 20, 30, 0];
const day = 86400000;
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
function back(end: number, n: number) {
  const t = new Date(end);
  t.setUTCFullYear(t.getUTCFullYear() - n);
  return +t;
}
const sources: Record<string, [string, string]> = {
  DJIA: ["FRED · DJIA", "https://fred.stlouisfed.org/series/DJIA"],
  SP500: ["FRED · S&P 500", "https://fred.stlouisfed.org/series/SP500"],
  stevedata: [
    "stevedata",
    "https://search.r-project.org/CRAN/refmans/stevedata/html/DJIA.html",
  ],
  CBOE: [
    "Cboe · SPX",
    "https://cdn.cboe.com/api/global/us_indices/daily_prices/SPX_History.csv",
  ],
  XUDLGPD: [
    "英格兰银行",
    "https://www.bankofengland.co.uk/statistics/details/further-details-about-gold-prices-against-us%24-data",
  ],
  XAU: ["GoldBroker · XAU/USD", "https://goldbroker.com/charts/gold-price"],
};
function Source({ id }: { id: string }) {
  const source = sources[id];
  return source ? (
    <a href={source[1]} target="_blank" rel="noreferrer">
      {source[0]}
    </a>
  ) : (
    <>本地 CSV · {id.split("/").at(-1)}</>
  );
}
export default function Chart({
  series,
  dow,
}: {
  series: ChartData;
  dow: boolean;
}) {
  const card = useRef<HTMLElement>(null);
  const { points, segments } = series;
  const start = Date.parse(points[0]?.date ?? "1871-01-01");
  const end = Date.parse(points.at(-1)?.date ?? "2026-01-01");
  const [range, set] = useState<WindowRange>([start, end]);
  const [log, setLog] = useState(true),
    [flags, showFlags] = useState(false),
    [full, expand] = useState(false);
  const [min, max] = range;
  const name = dow ? "道琼斯" : "标普 500";
  const zoom = useCallback(
    ([a, b]: WindowRange) => {
      if (!Number.isFinite(a + b) || b <= a) return;
      const width = Math.min(
        end - start,
        Math.max(92 * day, Math.round((b - a) / day) * day),
      );
      const left = Math.max(
        start,
        Math.min(Math.round(a / day) * day, end - width),
      );
      set([left, left + width]);
    },
    [start, end],
  );
  useEffect(() => {
    if (!full) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const sync = () => {
      if (!document.fullscreenElement) expand(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (document.fullscreenElement) void document.exitFullscreen();
        expand(false);
      }
    };
    document.addEventListener("fullscreenchange", sync);
    window.addEventListener("keydown", escape);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("fullscreenchange", sync);
      window.removeEventListener("keydown", escape);
    };
  }, [full]);
  function toggle() {
    if (full && document.fullscreenElement) void document.exitFullscreen();
    if (!full)
      void card.current?.requestFullscreen?.().catch(() => {
        /* 不支持原生全屏时使用固定视口 */
      });
    expand(!full);
  }
  function scale(factor: number) {
    const mid = (min + max) / 2,
      half = ((max - min) * factor) / 2;
    zoom([mid - half, mid + half]);
  }
  const label = dow ? "Dow / Gold" : "S&P 500 / Gold";
  const stocks = segments
    .filter((s, i) => s.stock !== segments[i - 1]?.stock)
    .map((s) => s.stock);
  const metals = [...new Set(segments.map((s) => s.gold))];
  return (
    <article
      ref={card}
      className={"chart" + (full ? " expanded" : "")}
      aria-label={name + "与黄金"}
    >
      <div className="chart-title">
        <div className="chart-actions">
          <button
            onClick={() => showFlags(!flags)}
            aria-pressed={flags}
            title="历史事件"
            aria-label="历史事件"
          >
            <Flag />
            事件
          </button>
        </div>
        <h2>
          {label} <span>· 月线</span>
        </h2>
        <button
          className="expand"
          onClick={toggle}
          aria-label={full ? "退出全屏" : "放大" + name}
          title={full ? "退出全屏" : "全屏查看"}
        >
          {full ? <Minimize2 /> : <Maximize2 />}
          {full ? "退出全屏" : "全屏"}
        </button>
      </div>
      <div className="toolbar">
        <div className="ranges">
          {years.map((n) => {
            const a = n ? Math.max(start, back(end, n)) : start;
            return (
              <button
                key={n}
                disabled={n > 0 && back(end, n) < start}
                aria-pressed={
                  max === end && a === min && (n === 0 || back(end, n) >= start)
                }
                onClick={() => zoom([a, end])}
              >
                {n ? n + " 年" : "全部"}
              </button>
            );
          })}
        </div>
        <div className="dates">
          <input
            aria-label="开始日期"
            type="date"
            min={iso(start)}
            max={iso(max - day)}
            value={iso(min)}
            onChange={(e) => zoom([e.target.valueAsNumber, max])}
          />
          <span>→</span>
          <input
            aria-label="结束日期"
            type="date"
            min={iso(min + day)}
            max={iso(end)}
            value={iso(max)}
            onChange={(e) => zoom([min, e.target.valueAsNumber])}
          />
        </div>
        <div className="chart-actions">
          <button
            title="放大时间范围"
            aria-label="放大时间范围"
            onClick={() => scale(0.5)}
          >
            <Plus />
          </button>
          <button
            title="缩小时间范围"
            aria-label="缩小时间范围"
            onClick={() => scale(2)}
          >
            <Minus />
          </button>
          <button
            title="重置区间"
            aria-label="重置区间"
            onClick={() => zoom([start, end])}
          >
            <RotateCcw />
          </button>
        </div>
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
      {points.length > 1 ? (
        <Plot
          label={label}
          series={series}
          log={log}
          range={range}
          zoom={zoom}
          flags={flags}
        />
      ) : (
        <div className="fallback">暂无可查看的历史，请先运行采集。</div>
      )}
      <div className="credits">
        <div>
          <b>股指</b>
          {stocks.map((id, i) => (
            <span key={id + i}>
              {i > 0 && " · "}
              <Source id={id} />
              {stocks.length > 1 &&
                (i === 0
                  ? "（至 2016 年）"
                  : i === 1
                    ? "（2017 年起）"
                    : "（近期补充）")}
            </span>
          ))}
        </div>
        <div>
          <b>现货黄金</b>
          {metals.map((id, i) => (
            <span key={id}>
              {i > 0 && " · "}
              <Source id={id} />
              {metals.length > 1 &&
                (i === 0 ? "（至 2017 年 5 月）" : "（2017 年 6 月起）")}
            </span>
          ))}
        </div>
        <span>每月取双方均有报价的最后一个交易日，当月随报价更新。</span>
      </div>
    </article>
  );
}
