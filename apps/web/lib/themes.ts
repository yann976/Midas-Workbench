export type ThemeId = "light" | "dark" | "paper" | "amber" | "mono";

export type ChartPalette = {
  line: string;
  preview: string;
  axisText: string;
  axisLine: string;
  splitLine: string;
  guideLine: string;
  guideColors?: readonly string[];
  pointerLine: string;
  pointerBg: string;
  pointerText: string;
  tooltipBg: string;
  tooltipBorder: string;
  tooltipText: string;
  flagLine: string;
  flagBg: string;
  flagBorder: string;
  flagText: string;
  dotStroke: string;
  sliderBorder: string;
  sliderFill: string;
  sliderHandle: string;
  sliderMove: string;
};

export const themes: readonly {
  id: ThemeId;
  name: string;
  desc: string;
  swatch: readonly string[];
}[] = [
  {
    id: "light",
    name: "经典浅色",
    desc: "浅灰白底 · 暖金曲线",
    swatch: ["#f4f6f6", "#b36508"],
  },
  {
    id: "dark",
    name: "暗夜终端",
    desc: "深海暗底 · 亮金曲线",
    swatch: ["#131c27", "#f0b23a"],
  },
  {
    id: "paper",
    name: "暖纸研报",
    desc: "暖米纸面 · 古铜曲线",
    swatch: ["#f4ece0", "#9f4f0b"],
  },
  {
    id: "amber",
    name: "琥珀黑金",
    desc: "纯黑暗房 · 琥珀高亮",
    swatch: ["#111214", "#ff9f1c"],
  },
  {
    id: "mono",
    name: "黑白红绿",
    desc: "纯黑净白 · 红绿标线",
    swatch: ["#0b0c0e", "#ffffff", "#ea3943", "#16c784"],
  },
] as const;

export const themeIds = new Set<string>(themes.map((t) => t.id));

export const chartPalettes: Record<ThemeId, ChartPalette> = {
  light: {
    line: "#b36508",
    preview: "#ce923b",
    axisText: "#444443",
    axisLine: "#72624e",
    splitLine: "#e9e7e2",
    guideLine: "#b85d19",
    pointerLine: "#9c7742",
    pointerBg: "#153441",
    pointerText: "#ffffff",
    tooltipBg: "#fffefb",
    tooltipBorder: "#dcae61",
    tooltipText: "#3f3525",
    flagLine: "#cb8b36",
    flagBg: "#fff7e6",
    flagBorder: "#dda345",
    flagText: "#874907",
    dotStroke: "#ffffff",
    sliderBorder: "#e9dfcf",
    sliderFill: "rgba(204,135,28,.12)",
    sliderHandle: "#e0ae55",
    sliderMove: "#dfc08c",
  },
  dark: {
    line: "#f0b23a",
    preview: "#d39c35",
    axisText: "#a4b3c2",
    axisLine: "#3b4c5e",
    splitLine: "#22303f",
    guideLine: "#d47f36",
    pointerLine: "#8ba4bc",
    pointerBg: "#26465c",
    pointerText: "#f2f7fb",
    tooltipBg: "#17222e",
    tooltipBorder: "#4e6a82",
    tooltipText: "#eaf1f8",
    flagLine: "#9d7d43",
    flagBg: "#1c2836",
    flagBorder: "#566e85",
    flagText: "#f2c66d",
    dotStroke: "#131c27",
    sliderBorder: "#293848",
    sliderFill: "rgba(240,178,58,.14)",
    sliderHandle: "#d89f36",
    sliderMove: "#52667a",
  },
  paper: {
    line: "#9f4f0b",
    preview: "#be7d33",
    axisText: "#4a4035",
    axisLine: "#85735d",
    splitLine: "#e8dcc9",
    guideLine: "#b44b24",
    pointerLine: "#8c6943",
    pointerBg: "#282c36",
    pointerText: "#fffaf1",
    tooltipBg: "#fffdf7",
    tooltipBorder: "#cfa063",
    tooltipText: "#3a2c1d",
    flagLine: "#bd7c35",
    flagBg: "#f9eedc",
    flagBorder: "#d3a15c",
    flagText: "#7a3b08",
    dotStroke: "#fffaf1",
    sliderBorder: "#e2d3bc",
    sliderFill: "rgba(159,79,11,.12)",
    sliderHandle: "#c7883a",
    sliderMove: "#cfb58f",
  },
  amber: {
    line: "#ffb340",
    preview: "#d48b22",
    axisText: "#b8ab96",
    axisLine: "#473c2a",
    splitLine: "#231f18",
    guideLine: "#e06d2b",
    pointerLine: "#c48c38",
    pointerBg: "#ff9f1c",
    pointerText: "#101010",
    tooltipBg: "#171511",
    tooltipBorder: "#8c6222",
    tooltipText: "#f7eedd",
    flagLine: "#a87728",
    flagBg: "#1d1810",
    flagBorder: "#7a5822",
    flagText: "#ffbe55",
    dotStroke: "#121417",
    sliderBorder: "#322a1d",
    sliderFill: "rgba(255,159,28,.16)",
    sliderHandle: "#ff9f1c",
    sliderMove: "#73582d",
  },
  mono: {
    line: "#f5f7f8",
    preview: "#9aa4ae",
    axisText: "#b6bec7",
    axisLine: "#3b4048",
    splitLine: "#1f2329",
    guideLine: "#ea3943",
    guideColors: ["#16c784", "#ea3943"],
    pointerLine: "#8a94a0",
    pointerBg: "#ffffff",
    pointerText: "#0a0b0d",
    tooltipBg: "#14161a",
    tooltipBorder: "#3a404a",
    tooltipText: "#ffffff",
    flagLine: "#626a75",
    flagBg: "#16191e",
    flagBorder: "#3b414a",
    flagText: "#eef2f5",
    dotStroke: "#101214",
    sliderBorder: "#2a2e35",
    sliderFill: "rgba(22,199,132,.14)",
    sliderHandle: "#16c784",
    sliderMove: "#4b525c",
  },
};
