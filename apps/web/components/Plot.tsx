"use client";
import { useEffect, useRef, useMemo } from "react";
import { init, use, type ECharts } from "echarts/core";
import { LineChart } from "echarts/charts";
import {
  TooltipComponent,
  GridComponent,
  DataZoomComponent,
  MarkPointComponent,
  GraphicComponent,
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import type { ChartData } from "@midas/shared";
import { chartPalettes, type ChartPalette, type ThemeId } from "../lib/themes";

use([
  LineChart,
  CanvasRenderer,
  GridComponent,
  TooltipComponent,
  DataZoomComponent,
  MarkPointComponent,
  GraphicComponent,
]);
const events = [
  ["1968-03-17", "伦敦金池解体"],
  ["1971-08-15", "美元与黄金脱钩"],
  ["1973-10-17", "石油危机"],
  ["1980-01-21", "1980 黄金高点"],
  ["1985-09-22", "广场协议"],
  ["1991-12-26", "苏联解体"],
  ["2000-03-10", "互联网泡沫"],
  ["2001-12-11", "中国入世"],
  ["2008-09-15", "雷曼破产"],
  ["2011-08-05", "美债降级"],
  ["2020-03-11", "新冠疫情"],
  ["2022-02-24", "俄乌冲突"],
];
const day = 86400000,
  gridLeft = 14,
  gridRight = 68,
  gridBottom = 104;
export type WindowRange = [number, number];
type Props = {
  label: string;
  series: ChartData;
  log: boolean;
  range: WindowRange;
  zoom: (r: WindowRange) => void;
  flags: boolean;
  guides?: number[];
  theme?: ThemeId;
};
const iso = (n: number) => new Date(n).toISOString().slice(0, 10);

function guideGraphics(
  chart: ECharts,
  guides: number[],
  top: number,
  bottom: number,
  palette: ChartPalette,
) {
  const x2 = chart.getWidth() - gridRight;
  const elements = [];
  for (const [i, value] of guides.entries()) {
    const y = chart.convertToPixel({ yAxisIndex: 0 }, value) as number;
    if (!Number.isFinite(y) || y < top + 2 || y > bottom - 2) continue;
    elements.push({
      type: "line",
      silent: true,
      z: 5,
      shape: { x1: gridLeft, y1: y, x2, y2: y },
      style: {
        stroke: palette.guideColors?.[i] ?? palette.guideLine,
        lineWidth: 1.25,
        lineDash: [6, 4],
        opacity: 0.85,
      },
    });
  }
  return elements;
}

function flagGraphics(
  chart: ECharts,
  series: ChartData,
  range: WindowRange,
  palette: ChartPalette,
) {
  const width = chart.getWidth() - gridRight - 1;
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
        style: { stroke: palette.flagLine, lineWidth: 1, lineDash: [4, 3] },
      },
      {
        type: "circle",
        silent: true,
        shape: { cx: x, cy: y, r: 3 },
        style: { fill: palette.line, stroke: palette.dotStroke },
      },
      {
        type: "rect",
        silent: true,
        shape: { x: left, y: top, width: w, height: 21, r: 2 },
        style: { fill: palette.flagBg, stroke: palette.flagBorder },
      },
      {
        type: "text",
        silent: true,
        style: {
          x: left + w / 2,
          y: top + 11,
          text: label,
          fill: palette.flagText,
          align: "center",
          verticalAlign: "middle",
          font: '12px "Microsoft YaHei UI","Microsoft YaHei",sans-serif',
        },
      },
    );
  }
  return graphics;
}
export default function Plot({
  label,
  series,
  log,
  range,
  zoom,
  flags,
  guides = [],
  theme = "light",
}: Props) {
  const palette = chartPalettes[theme];
  const plotRef = useRef<HTMLDivElement>(null);
  const ref = useRef<HTMLDivElement>(null);
  const instance = useRef<ECharts | null>(null);
  const selection = useRef<HTMLDivElement>(null);
  const crossLine = useRef<HTMLDivElement>(null);
  const crossTag = useRef<HTMLDivElement>(null);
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
    const { points } = series;
    const first = Date.parse(points[0].date),
      end = Date.parse(points.at(-1)!.date);
    const data = points.map((p) => [Date.parse(p.date), p.value]);
    const byTime = new Map(points.map((p) => [Date.parse(p.date), p]));
    const axis = {
      color: palette.axisText,
      fontSize: 12,
      fontFamily: "Arial",
    };
    chart.setOption({
      animation: false,
      useUTC: true,
      grid: {
        left: gridLeft,
        right: gridRight,
        top: flags ? 66 : 22,
        bottom: gridBottom,
      },
      xAxis: {
        type: "time",
        min: first,
        max: end,
        boundaryGap: false,
        axisPointer: {
          snap: true,
          label: {
            show: true,
            formatter: ({ value }: { value: number }) => iso(value),
            backgroundColor: palette.pointerBg,
            color: palette.pointerText,
            fontWeight: 600,
            padding: [6, 10],
            margin: 5,
          },
        },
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
        axisLine: { lineStyle: { color: palette.axisLine } },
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
        splitLine: { lineStyle: { color: palette.splitLine } },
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
          left: gridLeft,
          right: gridRight,
          bottom: 12,
          height: 48,
          showDataShadow: false,
          brushSelect: false,
          backgroundColor: "transparent",
          borderColor: palette.sliderBorder,
          fillerColor: palette.sliderFill,
          handleSize: "80%",
          handleStyle: {
            color: palette.sliderHandle,
            borderColor: palette.line,
          },
          moveHandleSize: 5,
          moveHandleStyle: { color: palette.sliderMove },
          textStyle: { color: palette.axisText },
          showDetail: true,
          labelFormatter: iso,
        },
      ].map((z) => ({
        ...z,
        filterMode: "filter",
        minValueSpan: Math.min(92 * day, end - first),
        startValue: first,
        endValue: end,
      })),
      tooltip: {
        trigger: "axis",
        confine: true,
        renderMode: "html",
        className: "ratio-value",
        transitionDuration: 0,
        backgroundColor: palette.tooltipBg,
        borderWidth: 1,
        borderColor: palette.tooltipBorder,
        padding: 12,
        axisPointer: {
          type: "line",
          lineStyle: { color: palette.pointerLine, type: "dashed" },
        },
        textStyle: { color: palette.tooltipText, fontSize: 13, lineHeight: 22 },
        formatter: (items: { dataIndex: number }[]) => {
          const p = points[items[0]?.dataIndex];
          if (!p) return "";
          return label + "   " + (p.value === null ? "—" : p.value.toFixed(4));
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
          lineStyle: { color: palette.line, width: 2 },
          itemStyle: { color: palette.line },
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
    function clearHover() {
      if (plotRef.current) delete plotRef.current.dataset.hoverY;
      if (crossLine.current) crossLine.current.style.display = "none";
      if (crossTag.current) crossTag.current.style.display = "none";
    }
    chart.on("updateAxisPointer", (event: unknown) => {
      const info = (event as { axesInfo?: { value?: number }[] }).axesInfo?.[0];
      const v = info?.value;
      const p = typeof v === "number" ? byTime.get(Math.round(v)) : undefined;
      if (!p || p.value === null) {
        clearHover();
        return;
      }
      const top = flags ? 66 : 22;
      const bottom = chart.getHeight() - gridBottom;
      const [, py] = chart.convertToPixel({ gridIndex: 0 }, [
        Date.parse(p.date),
        p.value,
      ]) as number[];
      if (!Number.isFinite(py) || py < top || py > bottom) {
        clearHover();
        return;
      }
      const text = p.value.toFixed(4);
      if (plotRef.current) plotRef.current.dataset.hoverY = text;
      if (crossLine.current) {
        crossLine.current.style.display = "block";
        crossLine.current.style.top = Math.round(py) + "px";
      }
      if (crossTag.current) {
        const clamped = Math.max(top, Math.min(py - 12, bottom - 24));
        crossTag.current.style.display = "flex";
        crossTag.current.style.top = Math.round(clamped) + "px";
        crossTag.current.textContent = text;
      }
    });
    chart.on("globalout", clearHover);
    // 只在主绘图区处理鼠标框选，导航器本身仍由 ECharts 管理。
    const canvas = ref.current!;
    const box = selection.current!;
    let anchor: number | undefined;
    const local = (e: PointerEvent) =>
      Math.min(
        chart.getWidth() - gridRight,
        Math.max(gridLeft, e.clientX - canvas.getBoundingClientRect().left),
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
  }, [series, log, zoom, flags, label, palette]);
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
              itemStyle: {
                color: palette.line,
                borderColor: palette.dotStroke,
                borderWidth: 1.5,
              },
              label: { show: false },
              data: last
                ? [{ coord: [Date.parse(last.date), last.value] }]
                : [],
            },
          },
        ],
      });
      const top = flags ? 66 : 22;
      const bottom = chart.getHeight() - gridBottom;
      const visibleGuides = guideGraphics(chart, guides, top, bottom, palette);
      if (plotRef.current) {
        delete plotRef.current.dataset.hoverY;
        if (crossLine.current) crossLine.current.style.display = "none";
        if (crossTag.current) crossTag.current.style.display = "none";
        plotRef.current.dataset.guides = guides
          .filter((v) => {
            const y = chart.convertToPixel({ yAxisIndex: 0 }, v) as number;
            return Number.isFinite(y) && y >= top + 2 && y <= bottom - 2;
          })
          .join(",");
      }
      chart.setOption(
        {
          graphic: [
            {
              id: "static-" + min + "-" + max + "-" + chart.getWidth(),
              type: "group",
              children: [
                ...visibleGuides,
                ...(flags
                  ? flagGraphics(chart, series, [min, max], palette)
                  : []),
              ],
            },
          ],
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
  }, [min, max, series, flags, log, zoom, guides, palette]);
  return (
    <div className="plot" ref={plotRef}>
      <div
        style={{
          position: "absolute",
          bottom: 12,
          left: gridLeft,
          right: gridRight,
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
            stroke={palette.preview}
            strokeWidth="1"
            fill="none"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </div>
      <div className="canvas" ref={ref} aria-label="历史比率走势图" />
      <div className="cross-y-line" ref={crossLine} aria-hidden />
      <div className="cross-y-tag" ref={crossTag} aria-hidden />
      <div className="selection" ref={selection} />
    </div>
  );
}
