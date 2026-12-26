# docker-deployment Specification

## Purpose

定义 Midas 在 Linux 服务器环境下的 Docker Compose 本地回环部署能力，涵盖服务存活与数据库就绪探活、最小权限网络与账户隔离、Linux 无头采集兼容以及可重复执行的部署与回滚契约。

## Requirements

### Requirement: 服务存活与就绪探活接口
Web 应用 SHALL 提供 `/health` 与 `/ready` 两个 HTTP GET 接口，返回结构化 JSON 状态与精确的 HTTP 状态码，且禁止触发任何第三方外部网络请求。

#### Scenario: 进程存活探活返回正常
- **WHEN** 客户端或容器探针请求 `GET /health`
- **THEN** 系统返回 HTTP `200` 与包含 `status: "ok"` 的 JSON，不依赖数据库连接或外部数据源

#### Scenario: 只读数据库正常时就绪探活返回正常
- **WHEN** 本地只读 PostgreSQL 正常可达且请求 `GET /ready`
- **THEN** 系统通过只读连接执行轻量连通性查询，返回 HTTP `200` 与包含 `status: "ready"` 及 `database: "ok"` 的 JSON

#### Scenario: 数据库不可用时就绪探活返回降级错误
- **WHEN** 数据库连接失败或查询超时且请求 `GET /ready`
- **THEN** 系统返回 HTTP `503` 与包含 `status: "not_ready"` 及明确错误状态的 JSON，不抛出未处理异常或泄露连接凭据

### Requirement: 本地回环隔离与最小权限容器编排
系统 SHALL 提供基于 Docker Compose 的容器化编排配置（包含 `postgres`、`migrate`、`web`、`worker` 服务），默认仅在宿主机 `127.0.0.1` 回环地址暴露 Web 端口，禁止将数据库或 Web 暴露到公网网卡。

#### Scenario: 宿主机回环绑定与数据库内网隔离
- **WHEN** 使用仓库提供的 `docker-compose.yml` 与环境变量配置启动服务
- **THEN** `web` 仅映射宿主机 `127.0.0.1:${WEB_PORT:-3100}` 到容器监听端口，`postgres` 不声明任何宿主机端口映射，数据持久化在命名卷中

#### Scenario: 读写凭据与生命周期分离
- **WHEN** 通过 Compose 启动各服务
- **THEN** `web` 容器仅接收只读连接 `READ_DATABASE_URL`，不得接收写权限凭据 `DATABASE_URL`；`migrate` 服务以幂等方式完成迁移后退出，`web` 与 `worker` 仅在数据库健康及迁移完成后启动，并响应 `SIGTERM` 优雅退出

### Requirement: Linux 容器无头浏览器采集适配
后台采集任务 SHALL 在 Linux 容器环境下支持读取 LBMA 公开美元上午定盘价，同时保持 Windows 开发机默认本机 Chrome 行为向后兼容。

#### Scenario: 指定系统 Chromium 路径启动无头采集
- **WHEN** 环境变量 `BROWSER_EXECUTABLE_PATH` 已配置（例如 Linux 容器中的 `/usr/bin/chromium`）
- **THEN** 采集进程使用该可执行路径并附带容器无头安全参数启动浏览器，仅访问既定公开页面与公开 JSON 接口

#### Scenario: 未指定可执行路径时保留默认通道行为
- **WHEN** 未设置 `BROWSER_EXECUTABLE_PATH`
- **THEN** 采集进程回退到 `BROWSER_CHANNEL`（默认 `chrome`）启动方式，既有 Windows 本地采集行为不受影响

#### Scenario: 调度进程启动时自动补齐缺失历史
- **WHEN** `worker` 以 `schedule` 模式启动且数据库中存在尚未成功落库的历史序列
- **THEN** 采集进程自动仅拉取缺失的历史序列并继续补齐日频快照，已成功落库的历史序列不重复全量重拉；单源失败记录错误而不阻塞后续定时调度

### Requirement: GHCR 成品镜像发布与零编译纯拉取部署
系统 SHALL 通过 GitHub Actions 自动构建并发布不含任何凭据或数据的 `linux/amd64` 成品镜像至 GHCR，同时提供纯拉镜像的 `docker-compose.prod.yml` 供 Linux VPS 零编译、零源码拉取部署，数据持久化至显式宿主机目录。

#### Scenario: 合并主干或打版本标签时自动发布成品镜像
- **WHEN** 代码合入 `main` 或推送 `v*` 版本标签
- **THEN** GitHub Actions 使用内建 `GITHUB_TOKEN` 构建 `web` 与 `worker` 的 `linux/amd64` 镜像并推送至 `ghcr.io/yann976/midas-web` 与 `ghcr.io/yann976/midas-worker`，打上 `sha-<7位>` 及对应分支或版本标签，镜像内不包含 `.env`、数据库密码或本地数据文件

#### Scenario: VPS 使用纯拉镜像与宿主机持久化目录运行
- **WHEN** 运维方在 Linux VPS 目录准备好 `docker-compose.prod.yml`、本地 `.env`（权限 `600`）与宿主机持久化目录 `${DATA_DIR:-./data}/postgres`，并执行 `docker compose -f docker-compose.prod.yml pull && docker compose -f docker-compose.prod.yml up -d`
- **THEN** 系统无需拉取源码或本地构建即可启动完整服务，所有数据库数据持久化在宿主机持久化目录中，容器日志启用轮转上限，`web` 仍仅绑定 `127.0.0.1:${WEB_PORT:-3100}` 且仅持有只读凭据，不向 GitHub 托管任何 VPS 登录凭据
