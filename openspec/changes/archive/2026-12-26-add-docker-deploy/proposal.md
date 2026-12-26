## Why

[Issue #13](https://github.com/yann976/Midas-Workbench/issues/13) 当前 Midas 仅支持在 Windows 开发机通过嵌入式 PostgreSQL 启动，缺少面向 Linux VPS（staging / production）的容器编排、服务探活接口与 Linux 无头浏览器适配，无法开展首次测试 VPS 部署。

## What Changes

- 新增 Web 探活接口 `/health`（进程存活）与 `/ready`（只读 PostgreSQL 连通性校验）。
- 适配 `apps/worker` 在 Linux 容器中读取 LBMA 公开定盘价：支持通过 `BROWSER_EXECUTABLE_PATH` 指定系统 Chromium 可执行路径及容器安全参数，保持 Windows 本机 Chrome 默认行为不变。
- 新增多阶段 `Dockerfile`（`web`、`worker`、`migrate` 目标）、`docker-compose.yml`、`.dockerignore` 与 `.env.example`：
  - `web` 仅绑定宿主机 `127.0.0.1:${WEB_PORT:-3100}`，仅持有只读连接 `READ_DATABASE_URL`。
  - `postgres` 仅在 Docker 内部网络可达，不暴露宿主机端口，数据通过命名卷持久化。
  - 全部配置走环境变量，容器支持 `SIGTERM` 优雅退出。
- 新增部署与运维手册 `docs/DEPLOY.md`（测试 VPS 与正式 VPS 部署、首次历史采集、SSH 隧道访问、每日 `pg_dump` 备份与恢复、回滚），同步更新 `README.md` 与 `docs/ARCHITECTURE.md`。
- 在 GitHub CI 中增加 `docker compose config` 校验与镜像构建验证，确保 Linux 镜像在合入前可构建。
- **排除项**：不做用户登录/认证模块（因仅暴露于 `127.0.0.1` 回环地址），不包含 Caddy 与公网 TLS 配置，不搭建自动 CD，不修改股金比率口径与前端视觉。

## Capabilities

### New Capabilities

- `docker-deployment`: 定义容器化本地回环部署、服务健康与就绪探活、Linux 无头采集适配及最小权限运行约束。

### Modified Capabilities

无。

## Impact

涉及 `apps/web`（`/health`、`/ready` 路由与测试）、`apps/worker`（`lbma.ts` 浏览器启动参数与测试）、根目录部署文件（`Dockerfile`、`docker-compose.yml`、`.dockerignore`、`.env.example`）、`.github/workflows/ci.yml` 及文档（`docs/DEPLOY.md`、`docs/ARCHITECTURE.md`、`README.md`）。不改动数据库 schema 与既有股金比率页面行为。
