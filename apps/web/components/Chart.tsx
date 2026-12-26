"use client";
import { useState, useRef, useEffect, useCallback } from "react";
import {
  Expand,
  Shrink,
  Maximize2,
  Minimize2,
  Plus,
  Minus,
  RotateCcw,
  Flag,
} from "lucide-react";
import type { ChartData } from "@midas/shared";
import type { ThemeId } from "../lib/themes";
import Plot, { type WindowRange } from "./Plot";

const years = [1, 3, 5, 10, 20, 30, 50, 0];
const dowGuides = [2, 20];
const noGuides: number[] = [];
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
    "stevedata 历史存档",
    "https://search.r-project.org/CRAN/refmans/stevedata/html/DJIA.html",
  ],
  CBOE: [
    "Cboe · SPX",
    "https://cdn.cboe.com/api/global/us_indices/daily_prices/SPX_History.csv",
  ],
  LONDON_GBP: [
    "O’Connor 英镑定盘档案",
    "https://data.mendeley.com/datasets/ddcsmwkfxw/2",
  ],
  BIS_GBP: [
    "BIS 同日汇率",
    "https://data.bis.org/topics/XRU/BIS%2CWS_XRU%2C1.0/D.GB.GBP.A",
  ],
  GOLDAMGBD228NLBM: [
    "伦敦上午定盘存档",
    "https://github.com/Jgallo-R/Clase4R4DS/blob/master/GOLDAMGBD228NLBM.csv.txt",
  ],
  XUDLGPD: [
    "英格兰银行",
    "https://www.bankofengland.co.uk/statistics/details/further-details-about-gold-prices-against-us%24-data",
  ],
  LBMA_AM: [
    "LBMA 官方上午定盘",
    "https://www.lbma.org.uk/prices-and-data/lbma-precious-metal-prices",
  ],
  XAU: ["GoldBroker 商业现货", "https://goldbroker.com/charts/gold-price"],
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
  theme = "light",
  maximized = false,
  onToggleMaximize,
}: {
  series: ChartData;
  dow: boolean;
  theme?: ThemeId;
  maximized?: boolean;
  onToggleMaximize?: () => void;
}) {
  const card = useRef<HTMLElement>(null);
  const { points, segments } = series;
  const start = Date.parse(points[0]?.date ?? "1871-01-01");
  const end = Date.parse(points.at(-1)?.date ?? "2026-01-01");
  const [range, set] = useState<WindowRange>([start, end]);
  const [log, setLog] = useState(true),
    [flags, showFlags] = useState(true),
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
        e.stopImmediatePropagation();
        if (document.fullscreenElement) void document.exitFullscreen();
        expand(false);
      }
    };
    document.addEventListener("fullscreenchange", sync);
    window.addEventListener("keydown", escape, true);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("fullscreenchange", sync);
      window.removeEventListener("keydown", escape, true);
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
  const metals = segments.filter((s, i) => s.gold !== segments[i - 1]?.gold);
  return (
    <article
      ref={card}
      className={
        "chart" + (maximized ? " maximized" : "") + (full ? " expanded" : "")
      }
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
        <h2>{label}</h2>
        <div className="chart-window-actions">
          {onToggleMaximize && !full && (
            <button
              className="expand"
              onClick={onToggleMaximize}
              aria-pressed={maximized}
              aria-label={maximized ? "还原" + name : "最大化" + name}
              title={maximized ? "还原到双图视图" : "最大化到当前工作区"}
            >
              {maximized ? <Shrink /> : <Expand />}
              {maximized ? "还原" : "最大化"}
            </button>
          )}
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
          {[
            ["对数", true],
            ["线性", false],
          ].map(([v, isLog]) => (
            <button
              key={v as string}
              aria-pressed={log === isLog}
              onClick={() => setLog(isLog as boolean)}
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
          guides={dow ? dowGuides : noGuides}
          theme={theme}
        />
      ) : (
        <div className="fallback">暂无可查看的历史，请先运行采集。</div>
      )}
      <div className="credits">
        <div className="credit-row">
          <b>股指</b>
          <div className="credit-items">
            {stocks.map((id, i) => (
              <span className="credit-item" key={id + i}>
                <Source id={id} />
                {stocks.length > 1 && (
                  <span className="credit-span">
                    {i === 0 ? "至 2016" : i === 1 ? "2017 起" : "近期补充"}
                  </span>
                )}
              </span>
            ))}
          </div>
        </div>
        <div className="credit-row">
          <b>黄金</b>
          <div className="credit-items">
            {metals.map(({ gold: id, from, fx }) => (
              <span className="credit-item" key={id}>
                <Source id={id} />
                {fx && (
                  <>
                    {" + "}
                    <Source id={fx} />
                  </>
                )}
                {metals.length > 1 && (
                  <span className="credit-span">
                    {id === "LBMA_AM" ? from : from.slice(0, 7)} 起
                  </span>
                )}
              </span>
            ))}
          </div>
        </div>
        <div className="credit-row credit-note">
          <b>口径</b>
          <span>每月取最后共同交易日比值，当月随最新报价更新。</span>
        </div>
      </div>
    </article>
  );
}
