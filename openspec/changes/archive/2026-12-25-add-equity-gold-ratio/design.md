## Context

本设计实现 [proposal.md](./proposal.md) 定义的「股市 / 黄金比率」能力，具体行为契约见 [specs/equity-gold-ratio/spec.md](./specs/equity-gold-ratio/spec.md)。

M0-1 已在 PR #10 合并。Issue #11 先完成 M0-2 的数据库准备，再实施采集、查询和展示。无 Docker 的开发机可用本地 PostgreSQL 16 二进制，数据保存在忽略的 .local 目录，Web 使用独立只读角色。
- [docs/ARCHITECTURE.md](../../../../docs/ARCHITECTURE.md)：Next.js 16 + tRPC v11 + PostgreSQL 16 + Drizzle ORM + Apache ECharts + Node/TS worker，Web 仅读 PostgreSQL。
- [docs/CONSTITUTION.md](../../../../docs/CONSTITUTION.md)：数据可追溯、原始值与衍生值分离、保留 vintage、禁止静默填充、金融计算先写固定样本测试。
- [PLAN.md](../../../../PLAN.md) §7：复用 `providers`、`datasets`、`series`、`observations`、`raw_payloads`、`ingestion_runs`、`data_issues` 表结构。

## Goals / Non-Goals

**Goals:**
- 为 Dow / Gold 与 S&P 500 / Gold 建立端到端的「本地原始数据落库 → 纯函数比率计算 → tRPC 查询 → 双视图对比页」设计方案。
- 在不依赖付费 CSV 墙的前提下，提供免费公开百年历史底座，同时保留手工 CSV 导入扩展口。
- 保持全栈 TypeScript，不引入额外运行时栈。

**Non-Goals:**
- 不设计通用宏观日历、告警、笔记或其余 47 条宏观指标的采集适配器。
- 不实现浏览器端实时 WebSocket 推送或盘中分钟级 K 线存储。
- 不为预计算比率单独建立事实表（缓存如后续需要另行评估）。

## Decisions

### 1. 原始序列分表存储，比率在读取层纯函数计算
- **决定**：将 DJIA、SP500 与黄金价格各自作为独立 `series` 写入 `observations`（带 `period_start`、`period_end`、`vintage_date`、`value`、`status`），比率计算放在 `packages/shared` 的纯函数模块中，由 `apps/web` 的 tRPC router 读取原始观测后实时计算返回。
- **理由**：符合原则第 2 条（原始值唯一事实来源），同一批原始序列可直接复用到后续总览看板、对比工作台、同比/分位/回测等计算中，且不产生衍生数据与原始数据修订不同步的问题。
- **备选方案**：在入库时预计算并持久化比率序列。放弃原因：一旦更新历史底座或切换金价口径，需维护级联重算，且不利于分别核对分子分母修订记录。

### 2. 历史序列和时间对齐

优先采用可追溯至指数发布方的收盘数据。2026-12-25 实测本机访问 Stooq 和 Yahoo 均返回 HTTP 403，不绕过限制。以 [stevedata](https://search.r-project.org/CRAN/refmans/stevedata/html/DJIA.html) 的道指日收盘（从 1896-10-07 起保留，1897 起展示完整年份）和 [Shiller / DataHub](https://datahub.io/core/s-and-p-500) 的历史标普月均（1871 起，早期为前身指数）为历史分子。分别对齐 [DataHub Gold](https://datahub.io/core/gold-prices)。
- 1960 前金价源按月重复年均价，校验同年十二行一致后只存一条年度原始值。股指按可用交易日或完整十二个月取均值，计算两者均值之比。1960 至 2016 采用月均价。周期首日只作横轴标签。
- 独立 local_csv 来源按标签、资产及频率标识，可显式选用同频段导入值。错误行中断整批，原文件仍留档。

### 3. 日频收盘

2017 起用 FRED 的 [DJIA](https://fred.stlouisfed.org/series/DJIA) 和 [SP500](https://fred.stlouisfed.org/series/SP500)（S&P Dow Jones Indices 提供），与新浪财经 GC 连续黄金期货日收盘按交易日对齐。后者是二手行情，保留源值，不视作官方结算或现货。不同步发布可能导致末日缺一边，展示各自最近可比日期。增量任务按日回看上游滚动窗口，按值去重，保留修订。UTC 日期尚未结束的日线不入库。原始行情仅限本机研究，不上传。

### 4. 历史底座与增量拼接规则显式分段、严格对齐
- **决定**：
  - 在 `packages/shared` 中定义拼接与计算契约：输入按时间分段配置的分子序列列表与分母序列列表（每段通过 `stock`、`gold` 关联来源，声明频率 `freq`、口径 `basis` 与起始日期 `from`）。
  - 同一观测期内，仅当分子与分母均有有效观测值且分母 `> 0` 时计算 `numerator / denominator`；单边缺失输出 `value: null, status: 'missing_component'`；分母 `<= 0` 输出 `value: null, status: 'invalid_denominator'`。
  - 响应结构返回 `points` 与 `segments`（包含每个交接日 `from`、交接前后来源、频率与口径变化说明），供前端在图表上绘制交接竖线与提示。
- **理由**：严格满足原则第 3、4 条（禁止静默前向填充、覆盖边界条件），同时清晰暴露历史均价与新浪 GC 期货合约之间的潜在基差。
- **备选方案**：对单边休市日自动前向填充（LOCF）上一交易日金价。放弃原因：会掩盖真实休市与数据缺口，违背项目原则；若未来研究需要平滑对齐，只能作为显式勾选且在图上高亮标注的衍生模式。

### 5. 前端页面 `/ratios/equity-gold` 采用同页双视图结构
- **决定**：
  - tRPC 新增 `ratios.equityGold` 只读查询，返回 `dowGold` 与 `sp500Gold` 两条计算结果、分段交接信息、数据新鲜度（`lastUpdatedAt`）及最近一次采集状态。
  - 页面提供视图布局切换（「同页对比」「仅看自研图」「仅看外部参照」）：
    - **自研交互图**：使用 Apache ECharts，使用 `type: 'time'` 时间轴、`connectNulls: false`（缺失点断线不连线），提供线性/对数纵轴切换、预设时间区间（5Y / 20Y / 50Y / Max）、交接日 `markLine` 与元数据栏。
    - **外部百年参照**：Dow / Gold 使用带 `sandbox` 属性与加载失败降级状态的 LongtermTrends `iframe`；S&P 500 / Gold 因 InvestmentVisual 不支持公开 iframe，提供带口径说明的外部参照卡片与新窗口打开按钮。
- **理由**：满足用户同页对比选型与口径交叉核验需求，同时确保任何外部站点故障都不会影响 Midas 核心只读链路。
- **备选方案**：强行用服务端代理绕过外部站点 `X-Frame-Options` 嵌入 InvestmentVisual。放弃原因：违反合规与安全边界，且维护脆弱。

## Risks / Trade-offs

- **[上游延迟或结构变化]** → 保留原始报文，退避重试，记录失败，页面继续展示本地历史并告知数据延迟。
- **[历史均价与新浪 GC 期货主力连续合约存在基差]** → 交接日通过 `segments` 元数据与图表 `markLine` 显式标出基差说明；由于底层存储按 `series` 分离，后续可无痛将增量金价切换为现货 XAUUSD 序列并重算比率。
- **[百年早期月频与近代日频混在同一时间轴上密度不均]** → ECharts 采用真实时间轴并分段展示频率说明，同时支持用户切换仅看「日频近代区间」或「全历史百年区间」。
- **[LongtermTrends 变更嵌入策略或本地离线导致 iframe 空白]** → 为 iframe 设置加载状态与超时/错误回退卡片，提供直接访问原站的外链，保证与自研视图完全解耦。
