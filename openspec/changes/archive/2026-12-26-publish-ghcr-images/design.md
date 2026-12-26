## Context

见 [proposal.md](./proposal.md)。既有 `Dockerfile` 与 `docker-compose.yml` 已支持源码构建，但在生产 VPS 上直接编译 Next.js 与安装 Chromium 会消耗大量 CPU 与内存。需要采用 Pull 安全模型：GitHub Actions 负责打包与推送公开成品镜像到 GHCR，VPS 仅负责拉取成品镜像、挂载本地持久化目录并从本地 `.env` 注入密码。

## Goals / Non-Goals

**Goals:**
- 让生产 VPS 完全免源码、免编译，升级只需 `docker compose -f docker-compose.prod.yml pull && docker compose -f docker-compose.prod.yml up -d`。
- 将 PostgreSQL 持久化目录明确落在宿主机 `${DATA_DIR:-./data}/postgres` 下，容器重建、镜像升级或切换 `IMAGE_TAG` 回滚均不丢失数据。
- 配置容器日志轮转（`max-size: 10m`, `max-file: 3`），防止长期运行撑爆 VPS 磁盘。
- 零 VPS 凭据上云、零密码进镜像。

**Non-Goals:**
- 不实现 GitHub Push 到 VPS 的 SSH 自动部署。
- 不打包 ARM64 镜像（按确认的 VPS 架构仅打包 `linux/amd64`）。

## Decisions

- **双 Compose 文件分离**：保留 `docker-compose.yml` 供本地源码构建调试；新增 `docker-compose.prod.yml` 专供 VPS 纯拉 GHCR 成品镜像（无 `build:` 段），避免 `up -d` 误触发现场编译。
- **宿主机显式持久化目录**：`docker-compose.prod.yml` 将 PostgreSQL 数据挂载到 `${DATA_DIR:-./data}/postgres:/var/lib/postgresql/data`（与 `ARCHITECTURE.md` 的 `/srv/midas/production/data/` 一致），比匿名/命名卷更直观，方便盘点与备份。
- **镜像标签策略**：
  - `main` 推送：`sha-<7位>` + `main`
  - `v*` 标签推送：`vX.Y.Z` + `sha-<7位>` + `latest`
  - 配合 `IMAGE_TAG` 环境变量，默认跟随 `main` 或锁定具体 `sha-<7位>` / `vX.Y.Z`，回滚只需改 `.env` 中的 `IMAGE_TAG` 后重新 `up -d`。
- **GHCR 可见性**：通过 `org.opencontainers.image.source` 标签将镜像关联到仓库 `yann976/Midas-Workbench`；首次推送后若账号默认策略将新包设为私有，需在 GitHub Packages 页面一键改为 Public 即可让 VPS 免登录 `docker pull`（已在 `docs/DEPLOY.md` 注明）。

## Risks / Trade-offs

- **公开镜像严禁包含任何敏感信息** → `.dockerignore` 排除 `.env*` 与 `.local/`，`Dockerfile` 构建期仅在 `RUN` 行传递非敏感占位连接串，运行时密码一律通过 VPS 本地 `.env` 注入。
- **宿主机绑定目录权限** → `postgres:16-alpine` 容器启动时以 `root` 执行官方 entrypoint 并自动 `chown` 数据目录给 `postgres` 用户，只需保证宿主机目录已创建（如 `mkdir -p data/postgres backups`）。
