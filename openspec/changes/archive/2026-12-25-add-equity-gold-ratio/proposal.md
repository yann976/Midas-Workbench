## Why

用户希望在 Midas 中率先落地「股市 / 黄金比率（Dow / Gold 与 S&P 500 / Gold）」观察页面，既能直观对比百年周期外部参照图与自研交互图，又能把全部原始数据落到本地数据库，支撑后续的衍生计算与研究扩展。先通过独立变更锁定该指标的数据口径与页面边界，可作为 Midas 首个垂直业务样板，暂不铺开其余宏观指标。

- 关联 [GitHub Issue #11](https://github.com/yann976/Midas-Workbench/issues/11)

## What Changes

- **本地历史底座与 CSV 导入**：支持由 worker 自动拉取免费公开百年历史源（stevedata 道指、Shiller S&P 500 月频、公开历史金价），并支持手工导入本地 CSV（兼容 Macrotrends 等历史导出文件），原始报文与原始观测值分离落库。
- **增量采集与按需比率计算**：worker 定时采集 FRED DJIA、SP500 与新浪 GC 黄金期货收盘增量并落库；Web 通过 tRPC 读取原始序列并在计算层按需计算 `Dow / Gold` 与 `S&P 500 / Gold`，显式标注历史底座与增量的交接日及来源切换，对单边缺失或零分母不做静默填充。
- **同页双视图对比页面**：在单一页面同时提供「Midas 自研交互图（ECharts，支持线性/对数轴与区间缩放）」和「外部百年参照（LongtermTrends iframe 嵌入 + InvestmentVisual 外链参照卡）」，便于直接对比选型与口径交叉核验。

### 排除项（Non-Goals）

- 不包含此前讨论的其他宏观经济指标（GDP、CPI、利率、中国信用等）。
- 不做盘中分钟级/逐笔高频行情，也不允许 Web 页面直连第三方行情 API。
- 不绕过 Macrotrends 付费墙或验证码自动抓取其受限 CSV；不嵌入不支持公开 iframe 的外部页面。
- 沿用 M0-1 工程脚手架，先完成 M0-2 所需本地数据库基础设施，不包含部署与认证。

## Capabilities

### New Capabilities

- `equity-gold-ratio`：覆盖 Dow / Gold 与 S&P 500 / Gold 的本地原始序列采集与 CSV 导入、历史底座与增量拼接的比率计算、以及自研 ECharts 与外部参照同页对比展示。

### Modified Capabilities

无。

## Impact

- 前置依赖：需在 `init-monorepo`（Issue #3）与 PostgreSQL/Drizzle 基础表就绪后实施。
- 涉及模块：`packages/db`（原始报文与序列/观测表及导入记录）、`packages/shared`（比率计算、日期对齐与拼接纯函数）、`apps/worker`（公开历史源与增量采集适配器、本地 CSV 导入命令）、`apps/web`（tRPC 查询接口与 `/ratios/equity-gold` 双视图对比页）。
