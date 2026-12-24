# Midas 全球宏观金融工作台

面向个人的全球宏观与金融数据工作台：增长、通胀、就业、利率、汇率、大宗与市场指标，统一到一个可比较、可标注、可告警的界面。

- 技术栈：TypeScript 全栈（Next.js 16 + tRPC + Drizzle + PostgreSQL）
- 范围：全球宏观与金融数据；不做个股、不做交易下单、不做数据再分发
- 部署：本机优先，预留 VPS 迁移
- 状态：M0 工程脚手架，已提供四个 TypeScript 工作区和静态检查

## 本地检查

建议使用 Node.js 22.20+（CI 使用 22.x）和 pnpm 9.15.9。在仓库根目录运行以下命令。

```sh
pnpm install --frozen-lockfile
pnpm lint
pnpm typecheck
```

两项检查通过 Turborepo 覆盖 `apps/web`、`apps/worker`、`packages/db` 和 `packages/shared`。当前无需启动数据库，尚未提供应用启动、测试或构建脚本。

## 文档

- [PLAN.md](./PLAN.md) — 产品范围、数据模型与里程碑
- [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) — 技术架构与协作流程总览
- [CONTRIBUTING.md](./CONTRIBUTING.md) — 分支、提交、PR 与合并规则
- [docs/WORKFLOW.md](./docs/WORKFLOW.md) — 一个任务从头到尾的操作步骤
