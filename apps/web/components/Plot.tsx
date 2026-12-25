"use client";
import { useEffect, useRef } from "react";
import { init, use, graphic } from "echarts/core";
import { LineChart } from "echarts/charts";
import {
  TooltipComponent,
  GridComponent,
  DataZoomComponent,
  MarkLineComponent,
  MarkPointComponent,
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
]);
type Props = {
  series: ChartData;
  color: string;
  log: boolean;
  range: number[];
  zoom: (range: number[]) => void;
};
export default function Plot({ series, color, log, range, zoom }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [min, max] = range;
  useEffect(() => {
    const chart = init(ref.current!);
    const { points, segments } = series;
    const data = points.map((p) => [Date.parse(p.date), p.value]);
    const last = points.findLast(
      (p) =>
        p.value !== null &&
        Date.parse(p.date) <= max &&
        Date.parse(p.date) >= min,
    );
    const span = max - min;
    const axis = { color: "#778187", fontSize: 11, fontFamily: "Arial" };
    const marker = segments
      .slice(1)
      .filter((s) => Date.parse(s.from) > min && Date.parse(s.from) < max)
      .map((s) => ({
        xAxis: Date.parse(s.from),
        name:
          s.freq === "D"
            ? s.gold === "GC"
              ? "日频 · 期货"
              : "日频 · CSV"
            : "月频 · 均价",
      }));
    chart.setOption({
      animation: false,
      useUTC: true,
      grid: { left: 12, right: 46, top: 38, bottom: 45 },
      xAxis: {
        type: "time",
        min,
        max,
        boundaryGap: false,
        splitNumber: 5,
        axisLabel: {
          ...axis,
          hideOverlap: true,
          margin: 14,
          formatter: (n: number) =>
            new Date(n).toISOString().slice(0, span < 8e7 * 365 * 2 ? 7 : 4),
        },
        axisLine: { lineStyle: { color: "#dee4e5" } },
        axisTick: { show: false },
      },
      yAxis: {
        type: log ? "log" : "value",
        logBase: 2,
        scale: true,
        position: "right",
        splitNumber: 5,
        axisLabel: {
          ...axis,
          formatter: (n: number) => Number(n.toPrecision(3)).toString(),
        },
        splitLine: { lineStyle: { type: "dashed", color: "#e3e7e7" } },
      },
      dataZoom: [
        {
          type: "inside",
          filterMode: "filter",
          minValueSpan: 86400000 * 30,
          zoomOnMouseWheel: "ctrl",
          moveOnMouseMove: true,
          preventDefaultMouseMove: false,
        },
      ],
      tooltip: {
        trigger: "axis",
        confine: true,
        renderMode: "richText",
        backgroundColor: "#162f37",
        borderWidth: 0,
        padding: 13,
        textStyle: { color: "white", fontSize: 12, lineHeight: 21 },
        formatter: (items: { dataIndex: number }[]) => {
          const p = points[items[0]?.dataIndex];
          if (!p) return "";
          const s = segments[p.segment];
          const n = p.numerator?.toFixed(2) ?? "缺失",
            g = p.denominator?.toFixed(2) ?? "缺失";
          return [
            p.date.slice(0, s.freq === "Y" ? 4 : s.freq === "M" ? 7 : 10) +
              "   " +
              { Y: "年均", M: "月均", D: "日收盘" }[s.freq],
            "指数   " + n + " 点",
            "黄金   $" + g + " / oz",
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
          showSymbol: false,
          connectNulls: false,
          data,
          clip: true,
          lineStyle: { color, width: 1.75 },
          itemStyle: { color },
          areaStyle: {
            color: new graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: color + "42" },
              { offset: 1, color: color + "02" },
            ]),
          },
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { color: "#899499", type: "dashed", width: 1 },
            label: { formatter: "{b}", color: "#6d797f", fontSize: 10 },
            data: marker,
          },
          markPoint: {
            silent: true,
            symbol: "circle",
            symbolSize: 8,
            itemStyle: { color, borderColor: "#fff", borderWidth: 1.5 },
            label: { show: false },
            data: last ? [{ coord: [Date.parse(last.date), last.value] }] : [],
          },
        },
      ],
    });
    let timer: ReturnType<typeof setTimeout>;
    chart.on("datazoom", () => {
      const z = (
        chart.getOption().dataZoom as { start: number; end: number }[]
      )[0];
      clearTimeout(timer);
      timer = setTimeout(
        () => zoom([min + (span * z.start) / 100, min + (span * z.end) / 100]),
        300,
      );
    });
    const observer = new ResizeObserver(() => chart.resize());
    observer.observe(ref.current!);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
      chart.dispose();
    };
  }, [series, color, log, min, max, zoom]);
  return <div className="plot" ref={ref} aria-label="历史比率走势图" />;
}
