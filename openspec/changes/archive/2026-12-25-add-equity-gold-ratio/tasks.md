# Tasks

## 1. 前置检查与数据库模型（packages/db）

- [x] 1.1 确认 M0-1（`init-monorepo`）与基础 PostgreSQL/Drizzle 环境已就绪，并创建本变更专用 GitHub Issue 回填到 `proposal.md`；验证 `pnpm typecheck` 与本地数据库连接正常
- [x] 1.2 在 `packages/db` 中落库或复用 `providers`、`datasets`、`series`、`observations`（含 `vintage_date` 与 `status`）、`raw_payloads`、`ingestion_runs`、`data_issues` 表及索引，并编写数据库迁移与版本修订保留测试（验证同观测期新值写入新 vintage 且历史时点查询不失真）

## 2. 比率计算与拼接核心（packages/shared）

- [x] 2.1 在 `packages/shared` 中按 TDD 先编写固定样本单元测试（覆盖正常值 `40000 ÷ 2500 = 16.00`、跨历史与增量拼接交接日元数据、单边休市缺期返回 `null + missing_component`、零或负金价返回 `null + invalid_denominator`），验证测试初跑失败后实现比率计算与分段拼接纯函数并使 Vitest 全部通过

## 3. 历史底座采集、CSV 导入与定时增量（apps/worker）

- [x] 3.1 实现免费公开百年历史底座适配器（stevedata 道指、Shiller S&P 500 月频、DataHub/World Bank 公开历史金价）并归档 `raw_payloads`；使用录制样本跑通契约测试并验证本地数据库可查到来源、起止日期、频率与单位
- [x] 3.2 实现本地 CSV 历史底座导入命令（兼容 Macrotrends 等历史导出格式，`provider = 'local_csv'` 独立落库并归档原文件），编写合法 CSV 导入与非法/缺失行拒静默填充的单元测试并验证通过
- [x] 3.3 实现 FRED DJIA、SP500 与新浪 GC 黄金期货的定时收盘增量采集任务及失败重试与日志记录，编写上游超时/报错降级测试并验证本地既有数据不受破坏且 `ingestion_runs` 留痕

## 4. 只读接口与同页双视图对比页（apps/web）

- [x] 4.1 实现 `ratios.equityGold` 只读 tRPC 接口（仅读 PostgreSQL，返回 Dow/Gold 与 S&P 500/Gold 序列、分段交接日、数据新鲜度及最近采集状态），编写接口集成测试验证响应契约与只读边界
- [x] 4.2 实现 `/ratios/equity-gold` 双视图对比页面：自研 Apache ECharts 图表（支持线性/对数坐标、时间区间缩放、交接日 `markLine`、`connectNulls: false` 断线及常驻元数据栏）与同页外部百年参照区（LongtermTrends `iframe` 含离线/加载失败降级卡片 + InvestmentVisual 参照外链卡片），并完成组件/端到端测试验证切换与降级行为

## 5. 全链路验收与静态检查

- [x] 5.1 运行 `pnpm lint`、`pnpm typecheck`、`pnpm test`、`pnpm build` 及 `openspec validate --all --strict --no-interactive`，并在浏览器手工验收 `/ratios/equity-gold`（自研图与外部参照同页对比、无控制台报错、模拟上游失败与离线降级均符合规格场景）

## Workflow follow-up

- 全部任务验证通过后运行 `openspec archive add-equity-gold-ratio`，核对合入 `openspec/specs/equity-gold-ratio/spec.md` 的内容并重跑严格校验。
- 随实现提交 PR，等待 CI 全绿并通过自查后 Squash 合并至 `main`。
