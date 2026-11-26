# Midas 全球宏观金融工作台 · 产品与技术规划

> 状态：v0.2（2026-11-26）
> 定位：面向个人的**全球宏观与金融数据**工作台，TypeScript 全栈，本地优先、可迁移到 VPS。
> 本文件是唯一事实来源。实现与本文不一致时，先改这里，再改代码。

**v0.2 关键变更（相对 v0.1 的个股投研版）**

- 市场范围从「A 股」改为**全球**。
- 研究对象从「个股」改为**宏观与金融数据序列**：增长、通胀、就业、政策利率、收益率、汇率、大宗、指数。
- 明确**不做具体交易**：不下单、不持仓、不做个股财报与选股。
- 部署从「VPS 为主」改为**本机优先**，预留 VPS 迁移路径。

---

## 1. 一句话定义

**Midas 把全球主要经济体的宏观数据、利率汇率、大宗与市场指标，收进一个可比较、可标注、可告警的工作台。**

它替代的是「FRED + 各国统计局 + 央行网站 + 财经日历 + Excel + 备忘录」这套拼凑流程。

### 1.1 解决的问题

| 现状痛点 | Midas 的解法 |
|---|---|
| 数据源分散在各国机构，口径、频率、单位都不一致 | 统一序列模型：来源、单位、频率、季调、地理维度全部结构化 |
| 跨国家/跨指标对比要手工拼 Excel | 多序列同图、重基（=100）、同比/环比/3 月均值等标准变换 |
| 宏观数据会修订，事后回看容易「后见之明」 | 保留 **vintage（发布版本）**，区分「当时看到的」与「现在看到的」 |
| 发布日、央行会议散落各处 | 统一经济日历，支持发布提醒与阈值告警 |
| 读过的图表和判断没有沉淀 | 笔记绑定序列与事件，可检索、可回溯 |
| 数据源挂了不知道 | 采集运行日志 + 数据新鲜度 + 缺口检测 |

### 1.2 核心闭环

```
巡检看板 → 发现异常 → 下钻序列 → 对比/变换 → 写判断
    ↑                                          ↓
    └──── 告警 / 日历 / 复盘 ←──── 持续跟踪 ────┘
```

### 1.3 成功标准

- 每个交易日（或每个工作日）**5 分钟内完成全球宏观巡检**，不需要再开其他网站。
- 覆盖 **6 个主要经济体 × 6 类核心指标**，每个指标至少 10 年历史。
- 数据发布后 **30 分钟内**入库并可在看板看到（日频/月频指标）。
- 任一序列都能回答：**来自哪里、什么单位、是否季调、上次更新是什么时候、有没有修订**。
- 核心页面 P95 首屏 < 2s（本机/同区域）。

---

## 2. 范围

### 2.1 覆盖对象

**经济体（MVP）**：美国、欧元区、中国、日本、英国、德国。
**V1 扩展**：加拿大、澳大利亚、韩国、印度、巴西、墨西哥等主要新兴市场。

**指标域**

| 域 | 典型指标 |
|---|---|
| 增长 | GDP（实际/名义）、工业产出、零售销售、PMI（制造/服务）、景气指数 |
| 通胀 | CPI、核心 CPI、PPI、PCE、房价指数 |
| 就业 | 失业率、非农、就业人数、时薪、职位空缺 |
| 货币与信用 | M2、社融、信贷增速、央行资产负债表 |
| 利率 | 政策利率、2Y/10Y 国债收益率、期限利差、实际利率 |
| 汇率 | 美元指数、主要货币对、实际有效汇率 |
| 大宗与市场 | 原油、黄金、铜、主要股指、VIX |
| 外部部门 | 贸易差额、经常账户、外汇储备 |

### 2.2 不做的事（Non-goals）

- ❌ 个股研究：财报、估值、选股、行业个股对比。
- ❌ 交易：下单、持仓、组合收益归因、券商对接。
- ❌ Level-2 / 逐笔 / 高频行情。
- ❌ 投资建议、信号荐股、收益承诺。
- ❌ 多租户 SaaS、团队协作、对外数据 API 或数据再分发。
- ❌ 自建宏观预测模型（V1 之前不做；先把「看数据」做好）。

### 2.3 功能分层

| 模块 | MVP | V1 | V2 |
|---|:--:|:--:|:--:|
| 全球宏观看板（增长/通胀/利率/汇率/大宗） | ✅ | | |
| 序列浏览器（搜索、筛选、元数据） | ✅ | | |
| 多序列对比 + 标准变换 | ✅ | | |
| 经济日历（发布、央行会议） | ✅ | | |
| 自选序列 / 主题分组 | ✅ | | |
| 笔记（绑定序列与事件） | ✅ | | |
| 数据新鲜度与采集状态 | ✅ | | |
| 告警（新数据、阈值、发布提醒、修订） | | ✅ | |
| 国家/指标热力图与排名 | | ✅ | |
| 序列 vintage 对比（初值 vs 最新） | | ✅ | |
| 自定义看板布局 | | ✅ | |
| 移动端 / PWA | 响应式 | PWA | |
| 预测/情景分析 | | | ✅ |

---

## 3. 信息架构

```
/                         全球宏观总览（关键指标卡片、热力图、当日发布）
/series                   序列浏览器（搜索 + 维度筛选 + 结果表）
/series/[id]              序列详情（图、元数据、历史版本、相关序列、笔记）
/compare                  对比工作台（多序列、变换、重基、区间）
/calendar                 经济日历（按国家/重要性/类型筛选）
/watchlist                自选（主题分组、迷你图、最新值）
/notes                    笔记库（标签、全文搜索）
/notes/[id]               笔记详情
/settings                 数据源、采集状态、通知渠道、外观
```

设计原则：

- **序列是导航中心**：图表上的任何点都能打开对应序列详情。
- **对比是核心动作**：默认支持「加一条序列」而不是来回切页面。
- **元数据可见**：单位、频率、季调、来源、更新时间常驻显示，不藏在弹窗里。
- **键盘优先**：`/` 搜索序列，`g d` 总览，`g c` 日历。

---

## 4. 功能说明

### 4.1 全球宏观总览

- 顶部：全球风险仪表（VIX、美元指数、美债 10Y、油价、金价）。
- 国家矩阵：6 个经济体 × 增长/通胀/政策利率/失业率/10Y，单元格显示最新值与趋势箭头，颜色按 z-score 或历史分位。
- 当日/本周发布：按重要性与时间排序，点击跳转序列。
- 自选主题卡片：用户固定关注的组合（如「美国通胀链条」「中国信用脉冲」）。

### 4.2 序列浏览器与详情

- 搜索：按标题、代码、来源、国家、主题；支持模糊匹配。
- 筛选：来源、数据集、频率、国家、单位、季调。
- 详情页：
  - 交互图（缩放、区间选择、发布点标记）。
  - 元数据：来源链接、数据集、序列代码、单位、频率、季调、覆盖区间、最后更新、下次发布。
  - 变换切换：原始值、同比、环比、3 月均值、指数化、z-score、差分。
  - 历史版本：初值/上次值/最新值对比（V1）。
  - 相关序列：同一数据集的其他维度、同主题跨国序列。
  - 笔记：该序列下的研究记录。

### 4.3 对比工作台

- 最多 8 条序列同图；支持双轴（单位不同）。
- 统一变换后对比：同比、指数化到起点 =100、z-score、3 月均值年化。
- 频率对齐策略显式化：按较低频率对齐，缺失不静默填充。
- 区间：1Y / 5Y / 10Y / Max / 自定义；可标记衰退区间与重大事件。
- 保存为「对比视图」，可加入看板。

### 4.4 经济日历

- 事件类型：数据发布、央行议息、央行讲话、国债拍卖（V1）。
- 字段：时间（含时区）、国家、事件、重要性、前值、预测（若数据源提供）、实际值、来源。
- 发布后自动回填实际值并关联到序列。
- 支持「仅看高重要性」与「仅看我的自选」。

### 4.5 自选与主题

- 自选序列分组（如「美国通胀」「全球利率」「中国高频」）。
- 每行显示最新值、变化、下次发布、迷你趋势图。
- 主题可包含序列 + 日历事件 + 笔记。

### 4.6 笔记

- Markdown（GFM），可绑定多个序列与日历事件。
- 标签、结论（例如「通胀粘性」「政策转向」）、置信度。
- 全文搜索；V1 支持序列时间线与双向链接。

### 4.7 告警（V1）

- 新观测发布；阈值上穿/下穿；同比连续 N 期上行/下行；数据修订超过阈值；发布前提醒。
- 渠道：邮件、通用 Webhook（可接飞书/Telegram/Server 酱）。
- 冷却与去重：同一规则 N 小时内只触发一次；时区按事件本地时间。

---

## 5. 技术架构

### 5.1 选型

| 层 | 选型 | 说明 |
|---|---|---|
| 框架 | **Next.js 16（Active LTS）+ React 19 + TS 5.x** | App Router，数据密集页用 RSC + Streaming |
| 样式 | **Tailwind CSS 4 + shadcn/ui（Radix）** | 设计 token 统一 |
| API | **tRPC v11 + TanStack Query + Zod** | 端到端类型安全 |
| 数据库 | **PostgreSQL 16 + Drizzle ORM** | 时序数据 + JSONB 元数据 |
| 图表 | **Apache ECharts** | 多序列、缩放、标记区间、热力图都成熟 |
| 队列 | **pg-boss**（MVP）→ 需要时 Redis/BullMQ | 复用 Postgres |
| 采集 | 独立 **worker 进程**（Node/TS） | 适配器 + 限流 + 重试 |
| 认证 | **Auth.js v5**，单用户白名单 | 本机可关闭登录，VPS 必须开启 |
| 搜索 | Postgres `pg_trgm` + FTS | 序列目录可达百万级，需分页与索引 |
| 观测 | pino + Sentry + `/api/health` | 采集任务必须可观测 |
| 测试 | Vitest + Playwright | 适配器用录制样本做契约测试 |
| 部署 | Docker Compose：`web` + `worker` + `postgres` | 本机起步，后续整机迁 VPS |

### 5.2 架构图

```mermaid
flowchart LR
  U[浏览器 / PWA] -->|HTTPS| W[Next.js web]
  W -->|tRPC| DB[(PostgreSQL)]
  WK[worker] -->|定时/队列| P[数据提供方]
  P -->|DBnomics / FRED / SDMX / CSV| WK
  WK -->|观测值 + vintage + 原始报文| DB
  WK -->|触发| A[告警: 邮件 / Webhook]
```

要点：

- **web 只读已落库数据**，页面不直连外部数据源。
- **原始报文归档**（`raw_payloads`），解析规则改了可以回放重算。
- **适配器隔离**：一个源故障只影响对应数据集，并在设置页显性提示。
- **vintage 优先**：宏观数据的修订是常态，存储层必须能表达「哪一天看到的哪个值」。

### 5.3 采集设计

```ts
interface MacroSource {
  readonly id: string;
  searchSeries(query: SeriesQuery): Promise<SeriesMeta[]>;
  fetchObservations(series: SeriesRef, range?: DateRange): Promise<Observation[]>;
  fetchReleases?(range: DateRange): Promise<ReleaseEvent[]>;
}
```

- **限流**：按提供方配置 QPS/并发；失败指数退避，最多 3 次。
- **增量**：按 `last_updated` / 发布日历拉取；全量校验每周一次。
- **修订检测**：同一 `(series, period)` 值变化时写入新 vintage，并记录修订幅度。
- **质量检查**：单位缺失、频率冲突、异常跳变、长时间未更新、序列断档。
- **调度**（UTC 存储，界面按用户时区展示）：

| 时间（UTC） | 任务 |
|---|---|
| 每小时 | 市场类序列（指数、汇率、大宗）收盘快照 |
| 每 6 小时 | 当日经济日历同步 |
| 每日 02:00 | 主要经济体日频/月频指标增量 |
| 每日 04:00 | 发布结果回填、修订检测 |
| 每周日 | 全量校验、缺口修复、序列元数据刷新 |

### 5.4 目录结构（建议）

```
walleye/
├─ apps/
│  ├─ web/                  # Next.js
│  │  ├─ app/
│  │  ├─ components/
│  │  ├─ server/            # tRPC routers/services
│  │  └─ lib/
│  └─ worker/
│     ├─ jobs/
│     └─ sources/           # dbnomics / fred / ecb / oecd / stooq ...
├─ packages/
│  ├─ db/                   # Drizzle schema、迁移、seed
│  ├─ shared/               # 类型、Zod、变换与频率对齐
│  └─ config/
├─ docs/
├─ docker-compose.yml
└─ PLAN.md
```

pnpm workspace + Turborepo。

---

## 6. 数据源

### 6.1 原则

1. **先聚合、后直连**：优先 DBnomics 这类聚合 API，用一套适配器覆盖多个国际机构。
2. **官方源优先**：FRED、ECB、OECD、IMF、BIS、各国统计局的原始口径。
3. **市场数据单独处理**：指数/汇率/大宗用收盘价即可，不追求实时。
4. **每个域至少一个备选源**，并记录数据血缘。

### 6.2 候选源

| 数据域 | 首选 | 备选 | 说明 |
|---|---|---|---|
| 多机构宏观聚合 | **DBnomics** | — | 聚合 IMF/OECD/Eurostat/BLS/ECB 等，JSON API，免 Key |
| 美国宏观 | **FRED** | BLS / BEA | 覆盖广、元数据好；需要免费 API Key |
| 欧元区 | **ECB Data Portal** | Eurostat | SDMX/JSON |
| OECD 国家 | **OECD Data Explorer** | DBnomics | SDMX |
| 中国 | **国家统计局 / 人民银行** | 东方财富宏观页 | 无稳定官方 API，需适配与校验 |
| 国际收支/信用 | **IMF / BIS** | World Bank | 季频/年频 |
| 市场指数 | **Stooq** | Yahoo Finance（非官方） | 日频收盘 |
| 汇率 | **ECB 参考汇率 / Stooq** | Yahoo | 日频 |
| 大宗 | **Stooq / Yahoo** | — | 日频 |
| 经济日历 | **DBnomics releases / 官方日历** | Trading Economics（付费） | 一致预期通常需付费 |
| 一致预期（可选） | Trading Economics / Haver | — | 付费，V1 再评估 |

### 6.3 合规与边界

- 仅个人研究使用，不对第三方提供数据或 API。
- 页面标注来源、口径与更新时间；金融数据仅供参考，不构成投资建议。
- 遵守各提供方条款与频率限制；不绕过鉴权、验证码或付费墙。
- 对外发布或商用前，必须替换为有授权的数据源。
- 本地数据可导出（CSV/JSON + 笔记 Markdown）。

---

## 7. 数据模型（草案）

> 金额与指标值统一 `numeric`；时间 `timestamptz`；频率与单位用受控枚举。

| 表 | 关键字段 | 说明 |
|---|---|---|
| `providers` | id, code, name, homepage, license_note | DBnomics / FRED / ECB… |
| `datasets` | id, provider_id, code, name, metadata(jsonb) | 数据集级元数据 |
| `series` | id, provider_id, dataset_id, code, title, unit, frequency, seasonal_adj, geo, dimensions(jsonb), source_url, first_period, last_period, last_updated_at | 序列目录，唯一键 (provider, code) |
| `observations` | series_id, period_start, period_end, vintage_date, value, status | 唯一键 (series_id, period_end, vintage_date)；`status` 处理缺失/预估 |
| `release_events` | id, country, event_type, title, scheduled_at, importance, source, series_id?, actual, previous, consensus, revised | 经济日历 |
| `themes` | id, name, color | 主题分组 |
| `series_themes` | theme_id, series_id | 多对多 |
| `watchlists` | id, name, sort_order | 自选分组 |
| `watchlist_items` | watchlist_id, series_id, sort_order, transform | 自选条目（可带默认变换） |
| `compare_views` | id, name, config(jsonb) | 保存的对比视图 |
| `notes` | id, title, content_md, conclusion, confidence, created_at, updated_at | 研究笔记 |
| `note_series` / `note_events` | note_id, series_id / event_id | 绑定 |
| `tags` / `note_tags` | — | 标签 |
| `alerts` | id, type, target(jsonb), params(jsonb), channel, enabled, cooldown_min, timezone | 告警 |
| `alert_events` | alert_id, triggered_at, payload, delivered | 触发记录 |
| `ingestion_runs` | job, provider, started_at, finished_at, rows, status, error | 采集日志 |
| `data_issues` | series_id?, kind, detail, detected_at, resolved_at | 质量问题 |
| `raw_payloads` | id, provider, endpoint, payload(jsonb), fetched_at | 原始报文 |

索引：

- `observations(series_id, period_end desc, vintage_date desc)`；数据量大时按年分区。
- `series(geo, frequency, unit)` 组合索引；`series.title` 建 `pg_trgm`。
- `release_events(scheduled_at)`。

### 7.1 观测与修订

```sql
-- 最新值
select distinct on (series_id, period_end) *
from observations
where series_id = $1
order by series_id, period_end, vintage_date desc;

-- 初值 vs 最新值
select period_end,
       max(value) filter (where vintage_date = first_vintage) as initial,
       max(value) filter (where vintage_date = latest_vintage) as latest
from observations ...
```

- 每次抓取写入 `vintage_date = 抓取日`；值未变则跳过，避免膨胀。
- 修订幅度超过阈值（如 10%）进入 `data_issues` 并可选告警。

### 7.2 变换语义

| 变换 | 定义 | 注意 |
|---|---|---|
| `level` | 原始值 | 显示单位与小数位 |
| `yoy` | 与去年同期比 | 仅适用于有季节性的水平值 |
| `mom` / `qoq` | 环比 | 季调与否影响解释 |
| `mom_saar` | 环比年化 | 月频常用 |
| `ma3` / `ma3_yoy` | 3 期均值 / 其同比 | 降噪 |
| `index` | 起点 = 100 | 跨单位对比 |
| `zscore` | 滚动窗口标准化 | 窗口需显示 |
| `diff` | 差分 | 利率、利差 |
| `real` | 名义值减通胀 | 需显式指定平减指数 |

规则：

- **存储原始值，变换在读取时计算**；派生结果可缓存但不作为事实来源。
- 频率对齐按**较低频率**，且不静默前向填充；需要填充时在图上明确标注。
- 时间轴以 `period_end` 为准；季频/年频的对齐方式在元数据中说明。
- 所有变换必须显示公式与参数，避免「黑箱图表」。

---

## 8. API 设计（tRPC）

| Router | 主要 procedure |
|---|---|
| `dashboard.get` | 国家矩阵、风险仪表、当日发布、自选卡片 |
| `series.search` | 关键词 + 维度筛选 + 分页 |
| `series.get` | 元数据 + 最新观测 + 下次发布 |
| `series.observations` | 区间、频率、变换、vintage |
| `series.compare` | 多序列 + 对齐 + 变换 |
| `calendar.list` | 时间范围、国家、重要性、类型 |
| `watchlist.*` | CRUD、排序、批量添加 |
| `compareView.*` | 保存/读取对比配置 |
| `note.*` | CRUD、搜索、按序列查询 |
| `alert.*` | 规则 CRUD、触发历史 |
| `admin.ingestion` | 运行记录、手动触发、问题列表 |

约定：

- 输入全部 Zod 校验；分页 `cursor + limit`。
- 响应带 `asOf` / `lastUpdated`，前端显性展示数据新鲜度。
- 外部 Webhook 用独立 REST 路由。

---

## 9. 里程碑

> 单人全职口径；兼职按 1.5–2 倍估算。

### M0 · 地基（约 1 周）

- pnpm + Turborepo；`web`/`worker`/`db`/`shared` 四个包。
- Docker Compose 起 Postgres；Drizzle 迁移；CI（lint + typecheck + test）。
- 基础布局、主题、单用户登录（本机可关）。
- 健康检查、结构化日志、采集运行日志页骨架。

**验收**：`docker compose up` 后可访问；CI 全绿。

### M1 · 数据核心（约 3 周）

- DBnomics + FRED 适配器；序列目录、观测、vintage 落库。
- 序列搜索与筛选；序列详情页 + 基础图表 + 元数据。
- 变换引擎（level/yoy/mom/index/zscore/ma3）。
- 采集调度与运行状态；数据新鲜度展示。

**验收**：美国 CPI、欧元区 HICP、中国 CPI、日本 CPI 可搜到、可画图、可切同比；数据延迟与来源可见。

### M2 · 工作台（约 2 周）

- 全球总览（国家矩阵、风险仪表）。
- 对比工作台（多序列、双轴、重基、保存视图）。
- 经济日历 + 发布回填。
- 自选/主题、笔记与搜索。

**验收**：从总览发现异常 → 下钻 → 加对比 → 写笔记，全程不离开应用；日历能显示未来 2 周主要央行会议与数据发布。

### M3 · 提醒与上线（约 2 周）

- 告警规则、邮件/Webhook、冷却与去重。
- 数据修订对比（初值 vs 最新）。
- 响应式、性能优化、错误边界。
- 本机一键部署；VPS 部署文档 + 备份/恢复脚本。

**验收**：连续 5 个工作日无人值守；断源时页面明确提示且不影响其他数据域；备份可恢复演练一次。

### V2 备选

更多新兴市场、自定义看板布局、序列共享/导出增强、情景分析、移动端 PWA 深化。

---

## 10. 风险与对策

| 风险 | 影响 | 对策 |
|---|---|---|
| 官方源无 API / 页面改版 | 中国等数据断更 | 适配器隔离 + 多源校验 + 原始报文回放 |
| 序列元数据混乱（单位/季调/频率） | 图表误读、对比失真 | 元数据入库 + 展示 + 契约测试 + 人工校验清单 |
| 修订导致「后见之明」 | 研究结论失真 | vintage 存储 + 初值/最新值对比 |
| 数据量增长（百万级观测） | 查询变慢 | 分区 + 覆盖索引 + 只查所需区间 |
| 一致预期需付费 | 日历信息不完整 | MVP 只展示前值/实际值，付费源作为 V1 选项 |
| 时区与发布时点 | 提醒错时 | 统一 UTC 存储，事件带原始时区，前端本地化 |
| 单机故障 | 数据与服务同时丢 | 每日 `pg_dump` + 异地副本；恢复演练 |
| 范围膨胀到个股/交易 | 精力分散 | 以 §2.2 为准，功能评审先问「是否服务于宏观判断」 |

---

## 11. 待确认问题

1. **经济体优先级**：MVP 的 6 个（美/欧/中/日/英/德）是否合适？是否要一开始就加印度、巴西？
2. **付费数据**：是否接受采购一致预期或商业宏观库（Trading Economics / Haver / CEIC / Wind）？
3. **市场数据频率**：日频收盘够用，还是需要分钟级（影响采集与存储成本）？
4. **告警渠道**：邮件 / 飞书 / Telegram / Server 酱，优先哪个？
5. **本机环境**：Windows + Docker Desktop，还是 WSL2？这会影响部署脚本与文件监听。
6. **笔记迁移**：是否需要导入现有 Obsidian/Notion 笔记？

---

## 12. 下一步

1. 确认 §11 的 1–3 项，锁定 MVP 数据域与是否付费。
2. 按 M0 初始化 monorepo，把 §7 落成 Drizzle schema。
3. 先打通「DBnomics 一个数据集 → 一条序列 → 一张图」的最短链路，再横向扩国家与指标。
