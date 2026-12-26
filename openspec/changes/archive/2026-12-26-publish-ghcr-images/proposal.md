## Why

[Issue #15](https://github.com/yann976/Midas-Workbench/issues/15) 当前 VPS 部署仍需在服务器上拉取源码并现场构建 Docker 镜像，既占用 VPS 内存与时间，也增加了维护成本。需要由 GitHub Actions 自动构建并发布无凭据的 `linux/amd64` 成品镜像至 GHCR，让 VPS 采用「纯拉镜像 + 显式持久化目录 + 本地 `.env` 注入密码」的安全 Pull 模式部署。

## What Changes

- 新增 `.github/workflows/release-images.yml`，在推送 `main`、打 `v*` 标签或手动触发时构建并发布 `linux/amd64` 成品镜像 `ghcr.io/yann976/midas-web` 与 `ghcr.io/yann976/midas-worker`（带 `sha-<7位>`、`main`、`vX.Y.Z` 与 `latest` 标签），镜像严禁包含任何凭据或本地数据。
- 新增 `docker-compose.prod.yml` 纯拉镜像编排：不声明 `build:` 段，使用显式宿主机目录 `${DATA_DIR:-./data}/postgres` 持久化数据库、配置容器日志轮转、保持 Web 仅绑定 `127.0.0.1:${WEB_PORT:-3100}` 且仅持只读连接，数据库不暴露宿主机端口。
- 更新 `.env.example`、`docs/DEPLOY.md`、`README.md`、`docs/ARCHITECTURE.md` 与 `.github/workflows/ci.yml`（同时校验 `docker-compose.yml` 与 `docker-compose.prod.yml`）。
- **排除项**：不在 GitHub Secrets 中托管任何 VPS SSH 账号或私钥；不增加登录模块与 Caddy；暂仅构建 `linux/amd64` 镜像。

## Capabilities

### New Capabilities

无。

### Modified Capabilities

- `docker-deployment` 新增 GHCR 成品镜像发布与零编译纯拉取持久化部署要求。

## Impact

涉及 `.github/workflows/release-images.yml`、`.github/workflows/ci.yml`、`docker-compose.prod.yml`、`.env.example` 及部署与架构文档。不修改应用业务逻辑与数据库 schema。
