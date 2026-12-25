"use client";
import { useEffect, useRef, useMemo } from "react";
import { init, use, type ECharts } from "echarts/core";
import { LineChart } from "echarts/charts";
import {
  TooltipComponent,
  GridComponent,
  DataZoomComponent,
  MarkLineComponent,
  MarkPointComponent,
  MarkAreaComponent,
  GraphicComponent,
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import type { ChartData } from "@midas/shared";

use([
  LineChart,
  CanvasRenderer,
  GridComponent,
  TooltipComponent,
  DataZoomComponent,
  MarkLineComponent,
  MarkPointComponent,
  MarkAreaComponent,
  GraphicComponent,
]);
const events = [
  ["1929-09-03", "1929 股市高点"],
  ["1971-08-15", "美元与黄金脱钩"],
  ["1980-01-21", "1980 黄金高点"],
  ["2000-03-10", "互联网泡沫"],
  ["2008-09-15", "雷曼破产"],
  ["2020-03-11", "新冠疫情"],
];
const color = "#b36508",
  day = 86400000;
export type WindowRange = [number, number];
type Props = {
  series: ChartData;
  log: boolean;
  range: WindowRange;
  zoom: (r: WindowRange) => void;
  flags: boolean;
};
const iso = (n: number) => new Date(n).toISOString().slice(0, 10);

function flagGraphics(chart: ECharts, series: ChartData, range: WindowRange) {
  const width = chart.getWidth() - 58;
  const lanes = [-1000, -1000];
  const graphics = [];
  for (const [date, label] of events) {
    const t = Date.parse(date);
    if (t < range[0] || t > range[1]) continue;
    const p = series.points.findLast(
      (p) => Date.parse(p.date) <= t && p.value !== null,
    );
    if (
      !p ||
      t - Date.parse(p.date) > 370 * day ||
      Date.parse(p.date) < range[0]
    )
      continue;
    const [x, y] = chart.convertToPixel({ gridIndex: 0 }, [
      Date.parse(p.date),
      p.value,
    ]) as number[];
    if (!Number.isFinite(y)) continue;
    const w = label.length * 12 + 16;
    const left = Math.max(8, Math.min(x - w / 2, width - w));
    const lane = lanes.findIndex((end) => end + 6 < left);
    if (lane < 0) continue;
    lanes[lane] = left + w;
    const top = 4 + lane * 25;
    graphics.push(
      {
        type: "line",
        silent: true,
        shape: { x1: left + w / 2, y1: top + 20, x2: x, y2: y },
        style: { stroke: "#cb8b36", lineWidth: 1, lineDash: [4, 3] },
      },
      {
        type: "circle",
        silent: true,
        shape: { cx: x, cy: y, r: 3 },
        style: { fill: color, stroke: "#fff" },
      },
      {
        type: "rect",
        silent: true,
        shape: { x: left, y: top, width: w, height: 21, r: 2 },
        style: { fill: "#fff7e6", stroke: "#dda345" },
      },
      {
        type: "text",
        silent: true,
        style: {
          x: left + w / 2,
          y: top + 11,
          text: label,
          fill: "#874907",
          align: "center",
          verticalAlign: "middle",
          font: '12px "Microsoft YaHei",sans-serif',
        },
      },
    );
  }
  return graphics;
}
export default function Plot({ series, log, range, zoom, flags }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const instance = useRef<ECharts | null>(null);
  const selection = useRef<HTMLDivElement>(null);
  const [min, max] = range;
  // 单独按日期绘制导航缩略图，避免内置阴影把缺值画成零。
  const preview = useMemo(() => {
    const { points } = series;
    const first = Date.parse(points[0].date),
      span = Date.parse(points.at(-1)!.date) - first;
    const values = points.map((p) =>
      p.value === null || (log && p.value <= 0)
        ? null
        : log
          ? Math.log(p.value)
          : p.value,
    );
    const valid = values.filter((v) => v !== null);
    const low = Math.min(...valid),
      height = Math.max(...valid) - low || 1;
    return values
      .map((v, i) =>
        v === null
          ? ""
          : (values[i - 1] == null ? "M" : "L") +
            (((Date.parse(points[i].date) - first) * 1000) / span).toFixed(2) +
            " " +
            (42 - (36 * (v - low)) / height).toFixed(2),
      )
      .join(" ");
  }, [series, log]);
  useEffect(() => {
    const chart = init(ref.current!);
    instance.current = chart;
    const { points, segments } = series;
    const first = Date.parse(points[0].date),
      end = Date.parse(points.at(-1)!.date);
    const data = points.map((p) => [Date.parse(p.date), p.value]);
    const axis = { color: "#444443", fontSize: 12, fontFamily: "Arial" };
    chart.setOption({
      animation: false,
      useUTC: true,
      grid: { left: 14, right: 57, top: flags ? 66 : 22, bottom: 104 },
      xAxis: {
        type: "time",
        min: first,
        max: end,
        boundaryGap: false,
        splitNumber: 8,
        axisLabel: {
          ...axis,
          hideOverlap: true,
          margin: 12,
          formatter: (n: number) => {
            const length = (end - first) / day;
            return iso(n).slice(0, length < 120 ? 10 : length < 850 ? 7 : 4);
          },
        },
        axisLine: { lineStyle: { color: "#72624e" } },
        axisTick: { show: false },
      },
      yAxis: {
        type: log ? "log" : "value",
        logBase: 2,
        scale: true,
        position: "right",
        splitNumber: 6,
        axisLabel: {
          ...axis,
          margin: 10,
          formatter: (n: number) => Number(n.toPrecision(4)).toString(),
        },
        splitLine: { lineStyle: { color: "#e9e7e2" } },
      },
      dataZoom: [
        {
          type: "inside",
          zoomOnMouseWheel: true,
          moveOnMouseMove: false,
          preventDefaultMouseMove: false,
        },
        {
          type: "slider",
          left: 14,
          right: 57,
          bottom: 12,
          height: 48,
          showDataShadow: false,
          brushSelect: false,
          backgroundColor: "transparent",
          borderColor: "#e9dfcf",
          fillerColor: "rgba(204,135,28,.12)",
          handleSize: "80%",
          handleStyle: { color: "#e0ae55", borderColor: color },
          moveHandleSize: 5,
          moveHandleStyle: { color: "#dfc08c" },
          showDetail: true,
          labelFormatter: iso,
        },
      ].map((z) => ({
        ...z,
        filterMode: "filter",
        minValueSpan: Math.min(7 * day, end - first),
        startValue: first,
        endValue: end,
      })),
      tooltip: {
        trigger: "axis",
        confine: true,
        renderMode: "richText",
        backgroundColor: "#fffefb",
        borderWidth: 1,
        borderColor: "#dcae61",
        padding: 12,
        axisPointer: {
          type: "line",
          lineStyle: { color: "#9c7742", type: "dashed" },
        },
        textStyle: { color: "#3f3525", fontSize: 13, lineHeight: 22 },
        formatter: (items: { dataIndex: number }[]) => {
          const p = points[items[0]?.dataIndex];
          if (!p) return "";
          const s = segments[p.segment];
          return [
            p.date.slice(0, s.freq === "Y" ? 4 : s.freq === "M" ? 7 : 10) +
              "   " +
              s.basis,
            "指数   " + (p.numerator?.toFixed(2) ?? "缺失") + " 点",
            "黄金   " + (p.denominator?.toFixed(2) ?? "缺失") + " USD/oz",
            s.stock + " / " + s.gold,
            p.value === null
              ? p.status === "missing_component"
                ? "缺少同期数据"
                : "金价无效"
              : "比率   " + p.value.toFixed(4) + " oz",
          ].join("\n");
        },
      },
      series: [
        {
          type: "line",
          id: "price",
          showSymbol: false,
          connectNulls: false,
          data,
          clip: true,
          lineStyle: { color, width: 2 },
          itemStyle: { color },
          markArea: {
            silent: true,
            itemStyle: { color: "rgba(202,151,65,.09)" },
            label: {
              position: "insideTop",
              formatter: "回推参照 · 年末",
              color: "#996629",
              fontSize: 11,
            },
            data:
              segments[0].stock === "dow-backcast"
                ? [[{ xAxis: first }, { xAxis: Date.UTC(1897, 0, 1) }]]
                : [],
          },
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { color: "#c6beb0", type: "dashed", width: 1 },
            label: {
              position: "insideStartTop",
              formatter: "{b}",
              color: "#796c57",
              fontSize: 10,
              backgroundColor: "#ffffffd9",
              padding: 3,
            },
            data: segments
              .slice(1)
              .filter((s) => s.stock !== "CBOE")
              .map((s) => ({
                xAxis: Date.parse(s.from),
                name:
                  s.from.slice(0, 4) +
                  " · " +
                  { D: "日频", M: "月均", Y: "年均" }[s.freq],
              })),
          },
        },
      ],
    });
    let timer: ReturnType<typeof setTimeout>;
    chart.on("datazoom", () => {
      const z = (
        chart.getOption().dataZoom as { startValue: number; endValue: number }[]
      )[0];
      clearTimeout(timer);
      timer = setTimeout(() => zoom([z.startValue, z.endValue]), 75);
    });
    // 只在主绘图区处理鼠标框选，导航器本身仍由 ECharts 管理。
    const canvas = ref.current!;
    const box = selection.current!;
    let anchor: number | undefined;
    const local = (e: PointerEvent) =>
      Math.min(
        chart.getWidth() - 57,
        Math.max(14, e.clientX - canvas.getBoundingClientRect().left),
      );
    function down(e: PointerEvent) {
      if (
        e.button !== 0 ||
        e.pointerType === "touch" ||
        !chart.containPixel({ gridIndex: 0 }, [
          local(e),
          e.clientY - canvas.getBoundingClientRect().top,
        ])
      )
        return;
      anchor = local(e);
    }
    function move(e: PointerEvent) {
      if (anchor === undefined) return;
      const x = local(e);
      Object.assign(box.style, {
        display: "block",
        left: Math.min(x, anchor) + "px",
        width: Math.abs(anchor - x) + "px",
        top: (flags ? 66 : 22) + "px",
      });
    }
    function cancel() {
      box.style.display = "none";
      anchor = undefined;
    }
    function up(e: PointerEvent) {
      if (anchor === undefined) return;
      const x = local(e);
      if (Math.abs(anchor - x) > 9) {
        const from = chart.convertFromPixel(
          { xAxisIndex: 0 },
          Math.min(x, anchor),
        ) as number;
        const to = chart.convertFromPixel(
          { xAxisIndex: 0 },
          Math.max(x, anchor),
        ) as number;
        zoom([from, to]);
      }
      cancel();
    }
    canvas.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("blur", cancel);
    return () => {
      clearTimeout(timer);
      canvas.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("blur", cancel);
      cancel();
      chart.dispose();
    };
  }, [series, log, zoom, flags]);
  useEffect(() => {
    const chart = instance.current!;
    function draw() {
      const visible = series.points.filter(
        (p) =>
          p.value !== null &&
          Date.parse(p.date) <= max &&
          Date.parse(p.date) >= min,
      );
      const last = visible.at(-1);
      // 在局部窗口细分对数刻度，避免只剩两条相距一倍的网格线。
      const values = visible.map((p) => p.value!).filter((v) => v > 0);
      const spread = Math.log2(Math.max(...values) / Math.min(...values));
      const base =
        spread > 0 ? 2 ** (1 / Math.min(256, Math.ceil(5 / spread))) : 2;
      chart.setOption({
        yAxis: { logBase: base },
        xAxis: {
          axisLabel: {
            formatter: (n: number) =>
              iso(n).slice(
                0,
                max - min < 120 * day ? 10 : max - min < 8 * 365 * day ? 7 : 4,
              ),
          },
          splitNumber: Math.max(
            3,
            Math.floor(chart.getWidth() / (max - min < 120 * day ? 108 : 92)),
          ),
        },
        dataZoom: [0, 1].map(() => ({ startValue: min, endValue: max })),
        series: [
          {
            id: "price",
            markPoint: {
              silent: true,
              symbol: "circle",
              symbolSize: 8,
              itemStyle: { color, borderColor: "#fff", borderWidth: 1.5 },
              label: { show: false },
              data: last
                ? [{ coord: [Date.parse(last.date), last.value] }]
                : [],
            },
          },
        ],
      });
      chart.setOption(
        {
          graphic: {
            id: min + "-" + max + "-" + chart.getWidth(),
            elements: flags ? flagGraphics(chart, series, [min, max]) : [],
          },
        },
        { replaceMerge: ["graphic"] },
      );
    }
    draw();
    const observer = new ResizeObserver(() => {
      chart.resize();
      draw();
    });
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, [min, max, series, flags, log, zoom]);
  return (
    <div className="plot">
      <div
        style={{
          position: "absolute",
          bottom: 12,
          left: 14,
          right: 57,
          height: 48,
        }}
        aria-hidden
      >
        <svg
          width="100%"
          height="48"
          viewBox="0 0 1000 48"
          preserveAspectRatio="none"
        >
          <path
            d={preview}
            stroke="#ce923b"
            strokeWidth="1"
            fill="none"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </div>
      <div className="canvas" ref={ref} aria-label="历史比率走势图" />
      <div className="selection" ref={selection} />
    </div>
  );
}
