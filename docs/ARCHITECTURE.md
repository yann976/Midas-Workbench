# Midas 架构与协作流程

> 状态：v0.3（2026-12-26）
> 本文回答两个问题：**系统怎么搭**、**我们怎么协作**。
> 产品范围与里程碑见 [PLAN.md](../PLAN.md)；协作规则见 [CONTRIBUTING.md](../CONTRIBUTING.md)；新手操作步骤见 [WORKFLOW.md](./WORKFLOW.md)；VPS 部署步骤见 [DEPLOY.md](./DEPLOY.md)。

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
| 已完成 | M0-1 四包工作区与静态检查（#3）、M0-2 PostgreSQL 数据底座与股市/黄金比率工作台（#11）、M0-3 Docker Compose 本地回环套件与探活（#13）、M0-4 GHCR 成品镜像发布与零编译部署（#15） |
| 里程碑 | M0 地基（已完成） / M1 数据核心 / M2 工作台 / M3 提醒与上线 |
| 部署状态 | dev 本机（Windows 嵌入式 PostgreSQL）+ 生产 Linux VPS（`/opt/midas`，GHCR 成品镜像 Pull 模式，已跑通上线） |

### 3.1 当前工作区示例

| 目录 | 用途 | 规则 |
|---|---|---|
| `D:/Projects/Midas-Workbench` | `main` 主目录（集成与同步） | 绝不直接开发或在本地合并，仅执行 `git pull --ff-only` |
| `D:/Projects/Midas-Workbench/walleye` | 日常开发 worktree | 保留 `.local/` 本地数据库与凭据；每次新任务从最新 `main` 切短分支并清理已合并的旧本地分支 |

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

### 4.6 部署与环境

当前采用 **dev 本机 + 生产 Linux VPS（`/opt/midas`）的 GHCR 成品镜像 Pull 安全模式**；后续随数据表与模块复杂度提升，再按需增设独立 staging（测试 VPS）与公网 HTTPS/认证。

#### 4.6.1 环境职责

| 环境 | 用途 | 位置 | 部署方式 | 数据 |
|---|---|---|---|---|
| **dev** | 日常开发与本机验收 | Windows（嵌入式 PostgreSQL 16） | `.\Midas.cmd` | `.local/pg16` 本地开发库 |
| **production（当前）** | 个人正式使用 | Linux VPS（`linux/amd64`，`/opt/midas`） | `docker-compose.prod.yml` 直拉 GHCR 成品镜像（Pull 模式） | `/opt/midas/data/postgres` + 每日 `pg_dump` 备份 |
| **staging（后续按需）** | 复杂迁移演练与预发验证 | 独立 Linux VPS | 拉取 `main` 成品镜像 | 独立数据库；可从 production 备份恢复演练 |

#### 4.6.2 实际交付拓扑（Pull 安全模式）

```mermaid
flowchart LR
  Dev["dev<br/>Windows 本机"] -->|push / PR| GH["GitHub"]
  GH -->|PR 检查| CI["GitHub CI<br/>OpenSpec / Lint / Test / Build / Docker"]
  GH -->|Squash 合并 main / tag| REL["Release Images<br/>构建 linux/amd64"]
  REL -->|推送无凭据成品| IMG["GHCR<br/>midas-web / midas-worker"]
  PRD["生产 VPS (/opt/midas)<br/>127.0.0.1:3100"] -->|主动 docker compose pull| IMG
```

核心安全边界：
- **不向 GitHub Secrets 托管任何生产 VPS 的 SSH 账号或私钥**（Pull 模式，服务器只出不进）。
- **成品镜像零凭据、零本地数据**；数据库密码只存放在 VPS 本地 `.env`（`chmod 600`）。
- 当前版本不含登录模块，Web 仅绑定宿主机 `127.0.0.1:3100`（通过本地 SSH 隧道访问），PostgreSQL 不暴露宿主机端口。未来如需挂公网域名，必须先补单用户认证与 Caddy HTTPS。

#### 4.6.3 为什么采用 Pull 模式（与后续双机演进）

| 原因 | 说明 |
|---|---|
| 凭据隔离 | GitHub 仅负责公开代码与无凭据镜像构建，拿不到生产 VPS 的登录权限 |
| 零编译 5 秒升级 | 镜像已在 GitHub Actions 构建完毕，VPS 只需 `pull && up -d`，不占 VPS 编译内存 |
| 持久化清晰 | 数据库数据显式落在 `/opt/midas/data/postgres`，升级、重建容器或按 `IMAGE_TAG` 回滚均不丢数据 |
| 平滑演进 staging | 后续数据模型复杂后，可零改动复用同一套 `docker-compose.prod.yml` 起独立 staging 演练迁移 |

#### 4.6.4 VPS 部署目录结构

```text
/opt/midas/
  docker-compose.prod.yml   # 纯拉镜像编排（不含 build）
  .env                      # 只存在服务器，权限 600，绝不进 Git 或镜像
  data/
    postgres/               # PostgreSQL 持久化数据目录
  backups/                  # 每日 pg_dump 备份
```

- 服务：`postgres`（仅内网）+ `migrate`（一次性幂等迁移）+ `web`（仅 `127.0.0.1:3100`，仅持只读 `READ_DATABASE_URL`）+ `worker`（常驻定时采集，启动自动补齐缺失历史）
- 镜像来源：`ghcr.io/yann976/midas-web` 与 `ghcr.io/yann976/midas-worker`，标签为 `sha-<7位>`、`main`、`vX.Y.Z` 与 `latest`
- 容器日志统一 `json-file` 轮转（`10m × 3`）

#### 4.6.5 分阶段落地

| 阶段 | 状态 | 做什么 |
|---|---|---|
| **阶段 0** | 已完成 | 可部署性基建：`Dockerfile`、`docker-compose.yml`、`/health`、`/ready`、环境变量、幂等迁移、Linux Chromium 适配 |
| **阶段 1** | 已完成 | GitHub Actions 自动构建发布 GHCR 成品镜像 + `docker-compose.prod.yml` 在 `/opt/midas` 跑通生产首次部署 |
| **阶段 2** | 后续按需 | 配置每日自动备份 cron 与恢复演练；按业务复杂度增设独立 staging VPS |
| **阶段 3** | 公网开放前 | 接入单用户登录认证与 Caddy HTTPS 反向代理后再考虑公网域名暴露 |

#### 4.6.6 发布流程

1. 本地工作区从最新 `main` 切短分支，按 OpenSpec 完成开发、测试与验收，最后归档规格
2. 提交并推送分支，开 PR，等待 GitHub CI 全绿（含 `docker compose config` 与镜像构建校验）
3. 在 GitHub 上 **Squash and merge** 合入 `main`（自动关闭 Issue 并删除远程分支）
4. 主目录执行 `git -C D:/Projects/Midas-Workbench pull --ff-only` 同步本地 `main`
5. 等待 `Release Images` 工作流将新成品镜像推送到 GHCR（正式打版可额外推 `vX.Y.Z` tag）
6. 在生产 VPS `/opt/midas` 执行备份后运行 `docker compose -f docker-compose.prod.yml pull && docker compose -f docker-compose.prod.yml up -d`
7. 验证 `/health`、`/ready` 与页面数据；若异常则把 `.env` 的 `IMAGE_TAG` 改回上一个 `sha-<7位>` 或 `vX.Y.Z` 快速回滚

**PR 只跑 CI，不发布镜像，也不部署。**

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
- PR 与推送到 `main` 时执行 OpenSpec 严格校验、冻结安装、四包 `lint` 和 `typecheck`
- CI 使用独立 PostgreSQL 16 服务，执行迁移、测试与 Next.js 构建，并校验 `docker-compose.yml` / `docker-compose.prod.yml` 及 `web` / `worker` 镜像构建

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

- [x] M0-1：monorepo 与工具链（#3）
- [x] M0-2 ~ M0-4：数据底座与股金比率（#11）、Docker 套件（#13）、GHCR 成品镜像发布（#15）
- [x] 确定 Node / pnpm 版本并写入 `package.json`
- [x] 补充 test / build / Docker 校验脚本并接入 CI
- [x] 编写 `Dockerfile`、`docker-compose.yml`、`docker-compose.prod.yml` 与 [DEPLOY.md](./DEPLOY.md)
- [x] 接入 GHCR 自动构建发布并跑通生产 VPS（`/opt/midas`）首次上线
- [ ] 为 `raw.githubusercontent.com` 增加 5xx 自动回退至 GitHub Contents API（提升新库冷启动稳定性）
- [ ] 配置生产 VPS 每日 `pg_dump` 定时备份与恢复演练
- [ ] 为公开仓库添加 LICENSE，核对新增数据源授权与使用条款
- [ ] 按需推进 M1 新模块（全球总览 / 增长通胀 / 利率信用 / 多序列对比等）
- [ ] 未来开放公网访问前补齐单用户登录认证、Caddy HTTPS 与独立 staging 演练机

---

## 10. 变更记录

| 日期 | 版本 | 变更 |
|---|---|---|
| 2026-11-28 | v0.1 | 初版：架构、协作模型、流程、术语 |
| 2026-11-30 | v0.2 | 补充 dev / staging / production 双机部署、CD 分阶段、备份与回滚 |
| 2026-12-26 | v0.3 | 同步 M0 全部交付状态、GHCR Pull 安全发布模型、`/opt/midas` 生产实机落地与 CI 容器校验 |
