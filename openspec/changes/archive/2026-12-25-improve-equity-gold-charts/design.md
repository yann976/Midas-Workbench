## Context

原图固定以二十年为默认范围，缩放时以当前窗口重建坐标系，全屏按钮仅隐藏另一图。FRED 的两条股指可能错日发布。

## Goals / Non-Goals

用 ECharts 自绘宽幅长周期图，让标注、时间选择及最新共同观测可核对。保持收盘比率、只读 Web、导入及原始序列版本追溯。

## Decisions

- 参照 [LongtermTrends](https://www.longtermtrends.com/dow-gold-ratio/) 的金棕线、右轴、事件旗标、底部导航和百年初始窗口。主图拖框，导航拖动选区，使用固定全域和受控时间窗，单图采用浏览器全屏及 CSS 视口后备。
- 1792 至 1896 以 [历史回推年末表](https://de.wikipedia.org/wiki/Dow_Jones_Industrial_Average) 和 [OnlyGold 年末表](https://onlygold.com/gold-prices/historical-gold-prices/) 独立构成可辨认的历史参照。1897 起保留年均、月均、日频原分段。缺任一源时仍能查看既有数据。
- [Cboe SPX](https://cdn.cboe.com/api/global/us_indices/daily_prices/SPX_History.csv) 仅补 FRED 最新日期之后且存在同期道指、黄金的工作日。最近 30 个已发布交易日逐日核对，出现差异停用候选，不修改已知数据。两边空值与单边缺值分开统计。

## Risks / Trade-offs

回推段不是现代指数，年末与年均不可等同。备选源网络、结构或核验异常时保留主源与缺口。外部图仍在独立参照区。
