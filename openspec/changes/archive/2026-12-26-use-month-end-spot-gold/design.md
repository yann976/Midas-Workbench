## Context

按 [Issue #11](https://github.com/yann976/Midas-Workbench/issues/11) 最新验收反馈，旧图的月均之比、年度回推、GC 期货与比率单位全部退出展示。

## Goals / Non-Goals

每月一个共同交易日观测，保留原始来源与修订。不做跨日填值、交易建议或日线展示。

## Decisions

- [英格兰银行 XUDLGPD](https://www.bankofengland.co.uk/statistics/details/further-details-about-gold-prices-against-us%24-data) 在 1979 年第三季度后有明确日观测说明，采用 1979-10 至 2017-05。之后采用 [GoldBroker XAU/USD](https://goldbroker.com/charts/gold-price) 的 close，禁用 fallback，校验品种、币种、重量单位、重复日期及价格。现货报价商并非官方基准。LBMA 历史表需要门户访问，不以 GC 或 CFD 替代。
- 2017 年前取 stevedata 道指和 Cboe SPX，之后以 FRED 为主，保留 30 日核验的 Cboe 补充规则。按来源标注日配对，收盘与伦敦报价时刻可不同。先配对后按月取最后有效值，保留实际日期。无配对月份留空。原始分量独立保存，CSV 只允许明确日期的日观测参与月末配对。
- ECharts 单图切换，轴指示器显示实际日期，提示只给比值，来源置下。保留缩放、全屏及独立外站参照。

## Risks / Trade-offs

无法保证不同市场的报价时间完全同步。源站故障保留历史并提示更新延迟。早期序列不满足同日条件，保留本地旧数据，不混入主图。
