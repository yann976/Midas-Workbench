"use client";
import { useState, useRef, useEffect, useCallback } from "react";
import {
  Maximize2,
  Minimize2,
  Plus,
  Minus,
  RotateCcw,
  Flag,
  ChevronDown,
} from "lucide-react";
import type { ChartData } from "@midas/shared";
import Plot, { type WindowRange } from "./Plot";

const years = [1, 5, 10, 30, 50, 100, 150, 0];
const day = 86400000;
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
function back(end: number, n: number) {
  const t = new Date(end);
  t.setUTCFullYear(t.getUTCFullYear() - n);
  return +t;
}
const fmt = (v: number | null | undefined) =>
  v?.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }) ?? "—";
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
  const [range, set] = useState<WindowRange>([
    Math.max(start, back(end, 100)),
    end,
  ]);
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
        Math.max(7 * day, Math.round((b - a) / day) * day),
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
  const visible = points.filter(
    (p) => Date.parse(p.date) >= min && Date.parse(p.date) <= max,
  );
  const valid = visible.filter((p) => p.value !== null);
  const first = valid[0],
    last = valid.at(-1);
  const seg = last && segments[last.segment];
  const both = visible.filter(
    (p) => p.numerator === null && p.denominator === null,
  ).length;
  const missing = visible.filter(
    (p) => (p.numerator === null) !== (p.denominator === null),
  ).length;
  const change =
    first?.value && last?.value != null
      ? (last.value / first.value - 1) * 100
      : null;
  const early = segments[0].stock === "dow-backcast";
  const stamp = last?.date.slice(
    0,
    seg?.freq === "Y" ? 4 : seg?.freq === "M" ? 7 : 10,
  );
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
          {name} / 黄金 <span>· {log ? "对数" : "线性"}坐标</span>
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
            title="重置百年区间"
            aria-label="重置百年区间"
            onClick={() => zoom([Math.max(start, back(end, 100)), end])}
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
          series={series}
          log={log}
          range={range}
          zoom={zoom}
          flags={flags}
        />
      ) : (
        <div className="fallback">暂无可查看的历史，请先运行采集。</div>
      )}
      <div className="plot-info">
        <span>拖框放大 · 滚轮缩放 · 拖动下方时间轴平移</span>
        <span>
          {iso(start).slice(0, 4)} 至 {iso(end)}
          {early ? " · 1897 年前为回推参照" : ""}
        </span>
      </div>
      <footer>
        <div className="metric">
          <span>
            {stamp ?? "无配对观测"} ·{" "}
            {seg?.stock === "CBOE"
              ? "Cboe 补充"
              : seg?.freq === "D"
                ? "日收盘"
                : seg?.basis}
          </span>
          <strong>
            {last ? last.value!.toFixed(2) : "—"} <small>oz</small>
          </strong>
        </div>
        <div>
          区间变化
          <b>
            {change !== null && valid.length > 1
              ? (change > 0 ? "+" : "") + change.toFixed(2) + "%"
              : "—"}
          </b>
        </div>
        <div>
          {dow ? "道琼斯" : "标普 500"}
          <b>{fmt(last?.numerator)} 点</b>
        </div>
        <div>
          黄金{seg?.gold === "GC" ? "期货" : ""}
          <b>${fmt(last?.denominator)} / oz</b>
        </div>
        <div>
          有效配对<b>{valid.length.toLocaleString("en-US")} 期</b>
        </div>
      </footer>
      <details>
        <summary>
          <ChevronDown />
          核对区间数据 · 单边缺值 {missing} 期 · 双边无报价 {both} 期
        </summary>
        <p>
          根据区间内的首末有效观测计算变化。同一观测期缺少任一报价时断线，不沿用上期值。
          {early && "早期回推段为历史股市年末值与年末金价之比。"}
        </p>
        <div className="table">
          <table>
            <thead>
              <tr>
                {[
                  "观测期",
                  "股指点位",
                  "金价 (USD/oz)",
                  "比率 (oz)",
                  "来源",
                  "口径",
                ].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...visible]
                .reverse()
                .slice(0, 60)
                .map((p) => {
                  const s = segments[p.segment];
                  return (
                    <tr key={p.date}>
                      <td>
                        {p.date.slice(
                          0,
                          s.freq === "Y" ? 4 : s.freq === "M" ? 7 : 10,
                        )}
                      </td>
                      <td>{fmt(p.numerator)}</td>
                      <td>{fmt(p.denominator)}</td>
                      <td>
                        {p.value?.toFixed(4) ??
                          (p.status === "invalid_denominator"
                            ? "无效金价"
                            : "缺值")}
                      </td>
                      <td>
                        {s.stock} / {s.gold}
                      </td>
                      <td>{s.basis}</td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
        <p>显示所选区间最近 60 期，缩放可检查更早数据。</p>
      </details>
    </article>
  );
}
