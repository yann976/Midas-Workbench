# Midas 架构与协作流程

> 状态：v0.1（2026-11-28）
> 本文回答两个问题：**系统怎么搭**、**我们怎么协作**。
> 产品范围与里程碑见 [PLAN.md](../PLAN.md)；协作规则见 [CONTRIBUTING.md](../CONTRIBUTING.md)；新手操作步骤见 [WORKFLOW.md](./WORKFLOW.md)。

---

## 1. 文档定位

| 文档 | 负责什么 |
|---|---|
| [PLAN.md](../PLAN.md) | 产品定位、范围、数据模型、里程碑 |
| **ARCHITECTURE.md（本文）** | 技术架构、代码结构、Git/Orca 协作模型、术语 |
| [CONTRIBUTING.md](../CONTRIBUTING.md) | 分支、提交、PR、合并的硬性规则 |
| [WORKFLOW.md](./WORKFLOW.md) | 一个任务从头到尾的操作步骤 |

原则：**同一件事只写在一个地方**，其他文档引用它，避免三份规则互相打架。

---

## 2. 项目一句话

Midas 是一个面向个人的全球宏观与金融数据工作台：把增长、通胀、就业、利率、汇率、大宗和市场指标收进一个可比较、可标注、可告警的界面。

不做个股、不做交易、不做数据再分发。

---

## 3. 当前状态（会随任务变化）

| 项 | 当前值 |
|---|---|
| 仓库 | `yann976/Midas-Workbench`（Public） |
| 默认分支 | `main` |
| `main` 保护 | PR + CI 必须通过，只允许 Squash |
| 已完成 | 产品规划、协作骨架、CI 配置 |
| 下一个任务 | M0-1：初始化 pnpm monorepo（Issue #3） |
| 里程碑 | M0 地基 / M1 数据核心 / M2 工作台 / M3 提醒与上线 |

### 3.1 当前工作区示例

| 目录 | Orca 显示名 | 当前分支 | 用途 |
|---|---|---|---|
| `D:/Projects/Midas-Workbench` | `main` | `main` | 集成与发布，不直接开发 |
| `D:/Projects/Midas-Workbench/walleye` | `m0-1-monorepo` | `feat/3-monorepo-scaffold` | 当前任务的工作区 |

注意：**目录名、Orca 显示名、Git 分支名是三个不同的东西**，可以不一样。以 `git branch --show-current` 为准。

---

## 4. 系统架构

### 4.1 逻辑架构

```mermaid
flowchart LR
  U["浏览器 / PWA"] --> W["Next.js Web<br/>App Router + tRPC"]
  W --> DB[("PostgreSQL")]
  WK["Worker<br/>采集 + 清洗 + 校验"] --> SRC["外部数据源<br/>DBnomics / FRED / ECB / OECD / Stooq"]
  SRC --> WK
  WK --> DB
  WK --> AL["告警渠道<br/>邮件 / Webhook"]
```

核心原则：

1. **Web 只读数据库**，页面永远不直连第三方数据源。
2. **采集与清洗在 worker**，通过定时任务和队列运行。
3. **原始报文先归档**，解析规则改了可以回放重算。
4. **观测值带 vintage**，区分「当时看到的」和「现在修订后的」。

### 4.2 技术栈（计划）

| 层 | 选型 | 状态 |
|---|---|---|
| 框架 | Next.js 16 + React 19 + TypeScript 5.x | 计划 |
| 样式 | Tailwind CSS 4 + shadcn/ui | 计划 |
| API | tRPC v11 + TanStack Query + Zod | 计划 |
| 数据库 | PostgreSQL 16 + Drizzle ORM | 计划 |
| 图表 | Apache ECharts | 计划 |
| 队列 | pg-boss（MVP） | 计划 |
| 认证 | Auth.js v5，单用户白名单 | 计划 |
| 采集 | 独立 worker 进程（Node/TS） | 计划 |
| 测试 | Vitest + Playwright | 计划 |
| 部署 | Docker Compose：web + worker + postgres | 计划 |

> 版本以实际安装时的 Active LTS 为准；M0-1 会确定 Node 与 pnpm 版本并写入 `package.json`。

### 4.3 代码结构（目标）

```text
walleye/
├─ apps/
│  ├─ web/                  # Next.js 应用
│  │  ├─ app/               # 路由
│  │  ├─ components/        # UI 与业务组件
│  │  ├─ server/            # tRPC routers / services
│  │  └─ lib/               # 工具、格式化
│  └─ worker/               # 采集与定时任务
│     ├─ jobs/
│     └─ sources/           # 数据源适配器
├─ packages/
│  ├─ db/                   # Drizzle schema、迁移、seed
│  ├─ shared/               # 类型、Zod、变换与频率对齐
│  └─ config/               # eslint / tsconfig / tailwind 预设
├─ docs/
├─ .github/                 # CI、Issue/PR 模板
├─ docker-compose.yml
├─ pnpm-workspace.yaml
├─ turbo.json
└─ PLAN.md
```

### 4.4 数据流

```text
外部数据源
  ↓ 适配器抓取
raw_payloads（原始报文归档）
  ↓ 解析 + 单位/频率/季调标准化
series + observations（带 vintage）
  ↓ 质量检查（缺口、异常、修订）
PostgreSQL
  ↓ tRPC 查询 + 变换
Next.js 页面 / 图表
```

变换（同比、环比、指数化、z-score 等）在**读取时计算**，不把派生值当作事实来源。

### 4.5 关键设计决策

| 决策 | 原因 |
|---|---|
| Web 不直连外部源 | 避免页面被第三方限流/改版拖垮 |
| 原始报文归档 | 解析错误可回放，不丢数据 |
| 观测值带 vintage | 宏观数据会修订，研究要避免后见之明 |
| 变换在读取时计算 | 原始值唯一事实来源 |
| 只做宏观与市场聚合 | 明确不做个股、交易、财报 |
| 本机优先部署 | 先跑通，再迁 VPS |
| 数据源先聚合后直连 | DBnomics 一套适配器覆盖多机构 |

---

## 5. 协作模型：Git + Orca

### 5.1 三个概念

| 概念 | 大白话 | 命令 |
|---|---|---|
| 提交（commit） | 一次存档 | `git commit` |
| 分支（branch） | 一条存档线 | `git switch <branch>` |
| 工作区（worktree） | 一个文件夹，检出**一个**分支 | `git worktree add` |

- 一个 worktree 同一时间只能检出一个分支。
- 一个分支可以有很多提交。
- 多个 worktree 可以同时检出不同分支，用于并行任务。
- **worktree 是本地目录，GitHub 看不到**；GitHub 只看分支和提交。

### 5.2 标准拓扑

```text
GitHub:
  main                ← 唯一正式分支，受保护

本地:
  worktree 1（主目录）      → main        （只做集成，不开发）
  worktree 2（任务目录）    → feat/3-...  （当前任务）
```

串行任务可以复用一个 worktree，切换分支即可；并行任务才需要多个 worktree。

### 5.3 命名约定

| 对象 | 约定 | 示例 |
|---|---|---|
| 功能分支 | `feat/<issue>-<slug>` | `feat/3-monorepo-scaffold` |
| 修复分支 | `fix/<issue>-<slug>` | `fix/12-quote-timeout` |
| 文档分支 | `docs/<slug>` | `docs/4-architecture` |
| 提交信息 | Conventional Commits | `feat(web): add health endpoint` |
| PR 标题 | 与提交信息同格式 | `feat(web): add health endpoint` |
| Orca 显示名 | 可读的任务名 | `m0-1-monorepo` |

分支名里的编号对应当前 Issue，但 Git 不会自动关联；关联靠 PR 正文的 `Closes #<issue>`。

### 5.4 Issue、PR、CI 分别是什么

| 东西 | 作用 | 是否必须 |
|---|---|---|
| Issue | 任务卡：目标、验收标准、不做什么 | 约定必须，GitHub 不强制 |
| PR | 合并申请：diff、讨论、CI 结果 | 保护分支下必须 |
| CI | 自动检查：lint / typecheck / test / build | 保护分支下必须通过 |

Issue 和 PR **共用同一个编号序列**。例如 #1 是 Issue、#2 是 PR、#3 又是 Issue。

### 5.5 `main` 保护规则

| 规则 | 当前值 |
|---|---|
| 必须通过 PR | ✅ |
| 必须 CI 通过（检查名 `CI`） | ✅ |
| 禁止直接 push | ✅ |
| 禁止 force push | ✅ |
| 禁止删除 `main` | ✅ |
| 要求线性历史（Squash） | ✅ |
| 管理员可紧急绕过 | ✅（`enforce_admins=false`） |

### 5.6 标准流程

```mermaid
sequenceDiagram
  autonumber
  actor You as 你
  participant WT as Worktree
  participant GH as GitHub
  participant CI as GitHub Actions

  You->>GH: 创建 Issue（目标 + 验收标准）
  You->>WT: 从 main 建分支
  WT->>WT: 实现 + 本地检查
  WT->>GH: push 分支
  WT->>GH: 创建 PR（Closes #issue）
  GH->>CI: 触发 CI
  CI-->>GH: 通过 / 失败
  You->>GH: 自查 diff，Squash merge
  GH-->>WT: 删除远程分支
  You->>WT: pull main，清理分支/worktree
```

### 5.7 删除与清理

| 操作 | 目录会删吗 | 分支名会删吗 | 提交会丢吗 |
|---|---|---|---|
| 删除本地分支 | ❌ | 本地 | 已合并的安全 |
| 删除远程分支 | ❌ | GitHub | 安全 |
| 删除 worktree | ✅ | 默认不删 | 已提交的安全 |

规则：

- 删除 worktree 前必须已提交并推送。
- 删除分支前确认已合并。
- 如果 worktree 正检出该分支，Git 会拒绝删除，先切走。

---

## 6. 日常开发步骤

### 6.1 一个任务的完整动作

```bash
# 1. 从最新 main 建分支
git switch -c feat/3-monorepo-scaffold main

# 2. 开发，然后本地检查
pnpm lint
pnpm typecheck
pnpm test

# 3. 提交并推送
git add <相关文件>
git commit -m "feat: ..."
git push -u origin HEAD

# 4. 开 PR
gh pr create --fill

# 5. 等 CI
gh pr checks

# 6. Squash 合并
gh pr merge --squash --delete-branch

# 7. 更新本地 main
git -C D:/Projects/Midas-Workbench pull --ff-only
```

### 6.2 完成定义（Definition of Done）

- [ ] 验收标准全部满足
- [ ] 本地检查通过
- [ ] CI 通过
- [ ] 自查 diff，无密钥、调试代码、无关改动
- [ ] 文档或 `PLAN.md` 已同步
- [ ] 已合并并清理分支

---

## 7. 环境与命令

### 7.1 当前 CI 行为

- CI 配置：`.github/workflows/ci.yml`
- 当前仓库还没有 `package.json`，所以 CI 会跳过真实检查
- M0-1 落地后，CI 会依次运行存在的 `lint` / `typecheck` / `test` / `build`
- 当前 CI 使用 Node 22 与 pnpm 9；M0-1 会把实际版本写入 `package.json`

### 7.2 计划中的常用命令

```bash
pnpm install
pnpm dev
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

具体脚本在 M0-1 中定义。

---

## 8. 术语表

| 术语 | 含义 |
|---|---|
| commit | 一次存档，有唯一哈希 |
| commit hash | 存档编号，如 `4553886`，不是版本号 |
| version / tag | 版本标签，如 `v0.1.0`，打在某个提交上 |
| branch | 一条开发线 |
| worktree | 检出某个分支的本地目录 |
| checkout | 把某个分支的文件放进目录 |
| fast-forward | main 直接向前移动，不产生合并节点 |
| squash merge | 把一个 PR 的多个提交压成一个提交合入 main |
| Issue | 任务卡 |
| PR | 合并申请 |
| CI | 自动检查 |
| Orca display name | 侧边栏显示的工作区名字，不是分支名 |

---

## 9. 待完善

- [ ] M0-1：monorepo 与工具链
- [ ] 补充 M0-2 ~ M0-4 的 Issue
- [ ] 确定 Node / pnpm 版本并写入 `package.json`
- [ ] 增加真实 CI 检查（lint / typecheck / test / build）
- [ ] 为公开仓库添加 LICENSE
- [ ] 数据源授权与使用条款核对
- [ ] 本机部署与 VPS 迁移方案
- [ ] 是否引入 CODEOWNERS / 多 agent review

---

## 10. 变更记录

| 日期 | 版本 | 变更 |
|---|---|---|
| 2026-11-28 | v0.1 | 初版：架构、协作模型、流程、术语 |
