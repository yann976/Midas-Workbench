## 1. GHCR 成品镜像发布与纯拉取编排

- [x] 1.1 编写 `.github/workflows/release-images.yml`，在 `main` 推送、`v*` 标签与手动触发时构建并推送 `linux/amd64` 成品镜像 `ghcr.io/yann976/midas-web` 与 `ghcr.io/yann976/midas-worker`
- [x] 1.2 编写纯拉镜像的 `docker-compose.prod.yml`（显式宿主机持久化目录 `${DATA_DIR:-./data}/postgres`、日志轮转、仅绑 `127.0.0.1:${WEB_PORT:-3100}`、Web 只读连接）并更新 `.env.example` 与 `.github/workflows/ci.yml` 配置校验

## 2. 文档与验证

- [x] 2.1 更新 `docs/DEPLOY.md`、`README.md` 与 `docs/ARCHITECTURE.md`，以「零编译拉 GHCR 成品镜像 + 本地 `.env` 与持久化目录」作为主部署路径，并写明升级、回滚、备份与 GHCR 公开检查说明
- [x] 2.2 运行 `openspec validate --all --strict --no-interactive`、`pnpm lint`、`pnpm typecheck`、`pnpm test`、`pnpm build`，并在 PR 的 GitHub CI 中验证 `docker-compose.prod.yml` 与双镜像构建
