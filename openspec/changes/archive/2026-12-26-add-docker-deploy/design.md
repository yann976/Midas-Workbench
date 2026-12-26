## Context

见 [proposal.md](./proposal.md) 的背景说明。当前仓库包含 `apps/web`（Next.js 16）、`apps/worker`（Node/tsx 采集进程）、`packages/db`（Drizzle/postgres 迁移与查询）与 `packages/shared`。现有本地开发依赖 Windows 嵌入式 PostgreSQL（`scripts/local-db.mjs`）和本机 Chrome，尚无面向 Linux VPS 的容器构建、编排与探活接口。

## Goals / Non-Goals

**Goals:**
- 以单份多阶段 `Dockerfile` 构建出 `web` 与 `worker`（含 `migrate` 复用）镜像，兼容 `linux/amd64` 与 `linux/arm64` VPS。
- 通过 `docker-compose.yml` 实现一条命令在任意干净 Linux VPS 启动完整栈（`postgres` + `migrate` + `web` + `worker`），Web 严格仅监听宿主机 `127.0.0.1`。
- `/health` 与 `/ready` 可被 Docker `HEALTHCHECK` 与运维脚本直接调用，且不泄露敏感信息。
- 在 GitHub Actions CI 中自动校验 `docker-compose.yml` 语法并实际构建 Docker 镜像，避免未经验证的 Dockerfile 进入 `main`。

**Non-Goals:**
- 不引入 Caddy、公网 TLS 证书与用户认证模块（当前仅 `127.0.0.1` 回环访问，通过 SSH 隧道或内网访问）。
- 不接入 GHCR 镜像推送与自动 CD 流水线（待测试 VPS 手动跑通后再推进）。
- 不修改 PostgreSQL 表结构或既有采集/计算口径。

## Decisions

- **基础镜像与包管理**：选用固定主版本的 `node:22-bookworm-slim`（与根 `package.json` 的 Node 22 + pnpm 9.15.9 对齐，通过 `corepack enable` 激活指定版本），避免 Alpine musl 与 Chromium / 原生依赖的兼容性坑。
- **Linux Chromium 来源**：在 `worker` 目标镜像中通过 Debian 官方仓库安装 `chromium` 并设置 `BROWSER_EXECUTABLE_PATH=/usr/bin/chromium`，而不是下载几百 MB 的 Playwright 独立浏览器包。在 `apps/worker/src/lbma.ts` 中抽离纯函数 `launchOptions(env)`，当存在 `BROWSER_EXECUTABLE_PATH` 时使用 `executablePath` 并附加 `--no-sandbox`、`--disable-dev-shm-usage`；未设置时沿用 `channel: env.BROWSER_CHANNEL || "chrome"`，既支持单元测试又保持 Windows 零回归。
- **独立 `migrate` 一次性服务**：Compose 中增加 `migrate` 服务（`restart: "no"`，`depends_on: postgres (service_healthy)`），执行 `pnpm --filter @midas/db migrate` 后退出；`web` 与 `worker` 通过 `depends_on: migrate (service_completed_successfully)` 启动，确保每次升级自动、幂等完成迁移与 `midas_reader` 授权，同时 `web` 容器完全不挂载 `DATABASE_URL` 写凭据。
- **回环绑定与最小暴露**：`web` 端口映射严格写为 `"127.0.0.1:${WEB_PORT:-3100}:3100"`；`postgres` 不声明 `ports:`，仅通过 Compose 默认私有网络互通；PostgreSQL 统一设置 `-c timezone=UTC`，容器日志输出至 stdout。
- **探活接口实现**：
  - `apps/web/app/health/route.ts`：`export const dynamic = "force-dynamic"`，直接返回 `200 { status: "ok", timestamp }`。
  - `apps/web/app/ready/route.ts`：通过抽离的可注入检查函数执行只读查询 `select 1`（超时保护 3 秒），成功返回 `200 { status: "ready", database: "ok" }`，异常时记录日志并返回 `503 { status: "not_ready", database: "error" }`（绝不把原始连接串返回给客户端）。
- **CI 镜像构建校验**：在 `.github/workflows/ci.yml` 增加校验步骤：使用临时环境变量跑 `docker compose config -q`，并对 `Dockerfile` 的 `web` 与 `worker` 目标执行 `docker build`（带 BuildKit 缓存），确保每次改动都不破坏 Linux 容器构建。

## Risks / Trade-offs

- **无登录认证仅适用于回环地址** → 在 `docker-compose.yml`、`.env.example` 与 `docs/DEPLOY.md` 中强约束端口仅绑定 `127.0.0.1`，并明确写明若未来改挂公网域名必须先补单用户认证。
- **VPS 上 Chromium 内存占用与共享内存不足** → 在 `worker` 中附加 `--disable-dev-shm-usage`，且仅在每日定时采集 LBMA 时短暂拉起并 `finally { await browser.close() }` 立即释放，同时在 `docs/DEPLOY.md` 标明建议内存（2C2G+）。
- **首次冷启动无历史数据** → 在 `worker` 的 `schedule` 模式启动时通过 `missingHistory()` 检测尚未成功落库（`last_updated_at is null`）的历史序列并自动补齐，随后自动执行日频补齐，实现 `docker compose up -d --build` 零手工灌库；同时保留 `docker compose run --rm worker history` / `daily` 供按需手动重跑。
