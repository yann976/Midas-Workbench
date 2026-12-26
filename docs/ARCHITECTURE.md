# Midas 架构与协作流程

> 状态：v0.2（2026-11-30）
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
| 已完成 | 产品规划、协作骨架、架构与流程文档、M0-1 四包工作区及静态检查（Issue #3） |
| 当前交付 | Issue #11 本机 PostgreSQL 数据底座、股市与黄金比率查询及双视图 |
| 里程碑 | M0 地基 / M1 数据核心 / M2 工作台 / M3 提醒与上线 |
| 部署目标 | dev 本机 + staging / production 两台独立 Linux（尚未搭建） |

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
| 部署 | Docker Compose + Caddy；dev 本机，staging / production 两台 Linux | 计划 |

> Node 与 pnpm 版本约束见根目录 `package.json`。当前共享配置保留在根目录，后续按需拆分。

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
| 双机隔离部署 | dev 本机，staging 与 production 各一台 Linux，互不影响 |
| 数据源先聚合后直连 | DBnomics 一套适配器覆盖多机构 |

### 4.6 部署与环境（目标）

采用 **dev 本机 + staging / production 两台独立 Linux** 的结构。不共用机器，不共用数据库。

#### 4.6.1 环境职责

| 环境 | 用途 | 位置 | 部署方式 | 数据 |
|---|---|---|---|---|
| **dev** | 日常开发 | Windows + Docker Desktop | 手动 `docker compose up` | 本地样本数据 |
| **staging** | 预发布验证、迁移演练 | Linux 机器 A | 合并 `main` 后自动部署 | 独立数据库；可定期从 production 恢复 |
| **production** | 正式使用 | Linux 机器 B | 打 tag + 手动批准 | 正式数据库；每日备份 |

#### 4.6.2 目标拓扑

```mermaid
flowchart LR
  Dev["dev<br/>Windows + Docker"] -->|push / PR| GH["GitHub"]
  GH -->|CI| CI["GitHub Actions"]
  CI -->|合并 main| IMG["镜像<br/>GHCR"]
  IMG -->|自动| STG["staging<br/>Linux A"]
  IMG -->|tag + 手动批准| PRD["production<br/>Linux B"]
```

#### 4.6.3 为什么用两台机器

| 原因 | 说明 |
|---|---|
| 故障隔离 | staging 被压测、迁移或误操作，不影响 production |
| 资源隔离 | 采集任务、构建、数据库互不抢 CPU/内存 |
| 迁移演练 | 可以在 staging 用 production 的备份演练升级 |
| 凭证隔离 | production 的密钥只存在 production |
| 回滚空间 | 出问题时有独立环境对照排查 |

成本上，staging 可以用较小的机器（2C2G / 2C4G），production 建议 2C4G 起。预算紧张时也不要合到一台机器。

#### 4.6.4 部署方式

每台 Linux 机器使用 Docker Compose：

```text
/srv/midas/staging/
  docker-compose.yml
  .env
  Caddyfile
  data/            # PostgreSQL 持久化卷

/srv/midas/production/
  docker-compose.yml
  .env
  Caddyfile
  data/
```

- 服务：`web` + `worker` + `postgres` + `caddy`
- 镜像从 GHCR 拉取，标签使用 `sha-<7位提交>` 与 `vX.Y.Z`
- 配置全部走环境变量；`.env` 只存在服务器，权限 `600`
- Caddy 负责 HTTPS 与反向代理
- 数据库不暴露公网，只走 Docker 内部网络

#### 4.6.5 分阶段落地

| 阶段 | 时间 | 做什么 |
|---|---|---|
| **阶段 0** | 现在（M0–M1） | 不搭 CD。只做可部署性：Dockerfile、compose、`/health`、环境变量、迁移 |
| **阶段 1** | M1 结束 | 手动 SSH 部署到 staging，跑通一次完整发布 |
| **阶段 2** | M2–M3 | GitHub Actions 构建镜像 → GHCR → 自动部署 staging；production 用 tag + 手动批准 |
| **阶段 3** | 上线后 | 备份、监控、恢复演练、依赖升级 |

先手动，再自动化。手动部署跑不通时，不要急着写 CD。

#### 4.6.6 发布流程

1. 功能分支提交，开 PR，CI 通过
2. Squash 合并到 `main`
3. CI 构建镜像并推送到 GHCR（标签带提交 SHA）
4. 自动部署到 staging
5. 在 staging 验收：首页、`/health`、一条真实数据链路
6. 验收通过，打 tag `vX.Y.Z`
7. production 部署需要手动批准（GitHub Environments）
8. 部署 production，跑 smoke test
9. 异常时回滚到上一个镜像 tag

**PR 只跑 CI，不部署。** staging 跟随 `main`，production 只跟随 tag。

#### 4.6.7 数据、迁移与备份

- production 每日 `pg_dump`，备份到另一台机器或对象存储
- 建议保留：7 份日备、4 份周备、12 份月备
- 迁移前先备份；迁移脚本尽量向后兼容（先加字段，再删旧字段）
- staging 定期从 production 备份恢复，用来演练迁移
- 如果备份含个人笔记/账号，恢复前先脱敏
- 每月至少做一次恢复演练，确认备份真的可用

#### 4.6.8 安全底线

- SSH 只用密钥，禁用密码登录
- 防火墙只开 22 / 80 / 443
- PostgreSQL 不暴露公网
- HTTPS 由 Caddy 自动签发
- 部署用户只给必要权限；`docker` 组等价于 root，能隔离就隔离
- 密钥放 GitHub Environments 或服务器 `.env`，永不进仓库
- 公开仓库意味着代码可见，但密钥必须不可见
- 固定基础镜像版本，定期更新系统和依赖

#### 4.6.9 回滚

- `.env` 里使用 `IMAGE_TAG` 控制版本
- 保留最近若干个镜像 tag
- 回滚时把 `IMAGE_TAG` 改成上一个版本，执行 `docker compose up -d`
- 数据库迁移优先设计成可向前修复；必要时用备份恢复
- 部署后必须跑 `/health` 和一个关键页面

#### 4.6.10 可部署性要求（现在就要遵守）

- [x] 配置全部来自环境变量
- [x] 提供 `/health` 和 `/ready`
- [x] 日志输出到 stdout
- [x] Web 无状态，不依赖本地文件
- [x] Worker 可重启、任务幂等
- [x] 数据库迁移可重复执行
- [x] 不把上传文件存本地磁盘，改用数据库或对象存储
- [x] 支持 SIGTERM 优雅退出
- [x] 时间统一按 UTC 存储，界面按用户时区展示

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
- CI 使用 Node 22 和根 `packageManager` 指定的 pnpm 9.15.9
- PR 与推送到 main 时执行 OpenSpec 严格校验、冻结安装、四包 lint 和 typecheck
- CI 使用独立 PostgreSQL 16 服务，执行迁移、测试与 Next.js 构建

### 7.2 常用命令

```bash
pnpm install --frozen-lockfile
pnpm lint
pnpm typecheck
```

在仓库根目录运行。数据库初始化、日常启动及测试见 [README](../README.md)。

### 7.3 当前 CD 行为

- 已接入 GitHub Actions 自动构建并发布 `linux/amd64` 成品镜像至 GHCR（`.github/workflows/release-images.yml`），随 `main` 与 `v*` 标签自动发布
- 生产/测试 VPS 采用 Pull 安全模式（不向 GitHub 托管任何 VPS SSH 账号或私钥），通过 `docker-compose.prod.yml` 直拉成品镜像、挂载宿主机持久化目录 `./data/postgres` 并从本地 `.env` 注入密码
- 详细部署、升级、备份与回滚步骤见 [DEPLOY.md](./DEPLOY.md)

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

- [x] M0-1：monorepo 与工具链
- [ ] 补充 M0-2 ~ M0-4 的 Issue
- [x] 确定 Node / pnpm 版本并写入 `package.json`
- [x] 补充 test / build 脚本并接入 CI
- [ ] 为公开仓库添加 LICENSE
- [ ] 数据源授权与使用条款核对
- [x] 编写 Dockerfile 与本地 `docker-compose.yml`（详见 [DEPLOY.md](./DEPLOY.md)）
- [ ] 准备 staging / production 两台 Linux 机器
- [ ] 手动部署一次 staging 并记录 runbook
- [ ] 接入 GHCR 构建、staging 自动部署、production 手动批准
- [ ] 建立每日备份与恢复演练
- [ ] 是否引入 CODEOWNERS / 多 agent review

---

## 10. 变更记录

| 日期 | 版本 | 变更 |
|---|---|---|
| 2026-11-28 | v0.1 | 初版：架构、协作模型、流程、术语 |
| 2026-11-30 | v0.2 | 补充 dev / staging / production 双机部署、CD 分阶段、备份与回滚 |
