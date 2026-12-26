## 1. 服务探活与 Linux 采集适配

- [x] 1.1 先写 Vitest 测试覆盖 `/health` 返回 `200`、`/ready` 在只读库正常时返回 `200` 与异常时返回 `503`（不泄露凭据），再实现 `apps/web/app/health/route.ts` 与 `apps/web/app/ready/route.ts` 并确认测试通过
- [x] 1.2 在 `apps/worker/src/lbma.ts` 抽离 `launchOptions` 并补充单元测试，核验设置 `BROWSER_EXECUTABLE_PATH` 时启用系统 Chromium 与容器参数、未设置时沿用默认 `chrome` 通道
- [x] 1.3 在 `apps/worker` 新增 `missingHistory()` 并在 `schedule` 启动时自动补齐缺失的历史序列，补充数据库集成测试验证仅补缺不重拉

## 2. Docker Compose 本地回环编排与部署文档

- [x] 2.1 编写多阶段 `Dockerfile`（`web` 与 `worker` 目标，含系统 Chromium 与 `HEALTHCHECK`）、`.dockerignore`、`docker-compose.yml`（`postgres`、`migrate`、`web` 仅绑 `127.0.0.1:${WEB_PORT:-3100}` 且只持 `READ_DATABASE_URL`、`worker`）与 `.env.example`，核对回环绑定与最小权限约束
- [x] 2.2 编写 `docs/DEPLOY.md`（测试 VPS 与正式 VPS 部署、首次历史/日频初始化、SSH 隧道访问、每日 `pg_dump` 备份与恢复、版本回滚），同步更新 `README.md` 与 `docs/ARCHITECTURE.md` 中的可部署性清单
- [x] 2.3 在 `.github/workflows/ci.yml` 增加 `docker compose config -q` 与 `web`/`worker` 镜像构建校验，确保 Linux CI 自动验证容器配置

## 3. 全量验证

- [x] 3.1 运行 `openspec validate --all --strict --no-interactive`、`pnpm lint`、`pnpm typecheck`、`pnpm test`、`pnpm build` 及本地 `/health`、`/ready` 实测，确认零回归
