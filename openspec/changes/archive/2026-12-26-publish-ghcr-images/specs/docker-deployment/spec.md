## ADDED Requirements

### Requirement: GHCR 成品镜像发布与零编译纯拉取部署
系统 SHALL 通过 GitHub Actions 自动构建并发布不含任何凭据或数据的 `linux/amd64` 成品镜像至 GHCR，同时提供纯拉镜像的 `docker-compose.prod.yml` 供 Linux VPS 零编译、零源码拉取部署，数据持久化至显式宿主机目录。

#### Scenario: 合并主干或打版本标签时自动发布成品镜像
- **WHEN** 代码合入 `main` 或推送 `v*` 版本标签
- **THEN** GitHub Actions 使用内建 `GITHUB_TOKEN` 构建 `web` 与 `worker` 的 `linux/amd64` 镜像并推送至 `ghcr.io/yann976/midas-web` 与 `ghcr.io/yann976/midas-worker`，打上 `sha-<7位>` 及对应分支或版本标签，镜像内不包含 `.env`、数据库密码或本地数据文件

#### Scenario: VPS 使用纯拉镜像与宿主机持久化目录运行
- **WHEN** 运维方在 Linux VPS 目录准备好 `docker-compose.prod.yml`、本地 `.env`（权限 `600`）与宿主机持久化目录 `${DATA_DIR:-./data}/postgres`，并执行 `docker compose -f docker-compose.prod.yml pull && docker compose -f docker-compose.prod.yml up -d`
- **THEN** 系统无需拉取源码或本地构建即可启动完整服务，所有数据库数据持久化在宿主机持久化目录中，容器日志启用轮转上限，`web` 仍仅绑定 `127.0.0.1:${WEB_PORT:-3100}` 且仅持有只读凭据，不向 GitHub 托管任何 VPS 登录凭据
