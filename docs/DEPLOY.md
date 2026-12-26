# Linux VPS 部署与运维手册（GHCR 成品镜像 Pull 模式）

本文说明如何在 Linux VPS（`linux/amd64`）上**零源码、零编译**直接拉取 GitHub Container Registry（GHCR）成品镜像运行 Midas。

> **安全边界**：
> 1. **镜像中绝不包含任何账号密码或本地数据**；所有数据库凭据仅保存在 VPS 本地的 `.env`（`chmod 600`）中，启动容器时动态注入。
> 2. **不向 GitHub 托管任何 VPS SSH 账号或私钥**（Pull 模式，服务器只主动向外拉取镜像）。
> 3. 当前版本不含用户登录模块，Web 强制仅绑定宿主机 `127.0.0.1:${WEB_PORT:-3100}`，PostgreSQL 不暴露宿主机端口。在未接入单用户认证前，请勿把端口改为 `0.0.0.0`。

---

## 1. 服务器前置要求与目录结构

- Linux `x86_64`（`linux/amd64`，建议 Ubuntu 22.04/24.04 或 Debian 12），建议 `2C2G` 及以上内存
- 仅需安装 `docker`（含 `docker compose` v2 插件）与 `curl`，**无需在 VPS 上安装 Node.js、pnpm 或 git**

VPS 上极简的持久化目录结构：

```text
/opt/midas/
├── docker-compose.prod.yml   # 纯拉镜像编排（不含 build）
├── .env                      # 仅存本机的配置与随机密码（chmod 600）
├── data/
│   └── postgres/             # PostgreSQL 持久化数据目录（容器重建/升级不丢数据）
└── backups/                  # 每日 pg_dump 备份目录
```

---

## 2. 首次部署（推荐：直接拉取 GHCR 成品镜像）

```bash
# 1) 创建目录（含显式持久化数据目录与备份目录）
sudo mkdir -p /opt/midas/data/postgres /opt/midas/backups
sudo chown -R "$USER:$USER" /opt/midas
cd /opt/midas

# 2) 下载编排文件与环境变量模板（无需克隆整仓源码）
curl -fsSL -o docker-compose.prod.yml \
  https://raw.githubusercontent.com/yann976/Midas-Workbench/main/docker-compose.prod.yml
curl -fsSL -o .env \
  https://raw.githubusercontent.com/yann976/Midas-Workbench/main/.env.example

# 若机房访问 raw.githubusercontent.com 返回 HTTP 503，可改用 GitHub Contents API 下载同一份文件：
# curl -fsSL -H "Accept: application/vnd.github.raw+json" -o docker-compose.prod.yml \
#   "https://api.github.com/repos/yann976/Midas-Workbench/contents/docker-compose.prod.yml?ref=main"
# curl -fsSL -H "Accept: application/vnd.github.raw+json" -o .env \
#   "https://api.github.com/repos/yann976/Midas-Workbench/contents/.env.example?ref=main"

# 3) 生成本机专属强随机密码并收紧权限（严禁把真实密码写入 Git 或镜像）
sed -i "s/replace-with-strong-hex-password/$(openssl rand -hex 24)/" .env
sed -i "s/replace-with-another-strong-hex-password/$(openssl rand -hex 24)/" .env
chmod 600 .env

# 4) 拉取成品镜像并启动（自动执行：postgres 启动 -> migrate 建表授权 -> web & worker 启动）
docker compose -f docker-compose.prod.yml pull
docker compose -f docker-compose.prod.yml up -d

# 5) 验证探活与端口仅绑定回环地址
curl -fsS http://127.0.0.1:3100/health
curl -fsS http://127.0.0.1:3100/ready
ss -tlnp | grep 3100   # 应仅看到 127.0.0.1:3100，不能出现 0.0.0.0:3100
```

> **首次拉取提示**：每次合入 `main` 或打 `v*` 标签后，GitHub Actions 的 `Release Images` 工作流会自动发布 `ghcr.io/yann976/midas-web` 与 `ghcr.io/yann976/midas-worker`。如果首次 `pull` 提示需要登录，说明 GitHub 账号默认把新建的 Package 设为了 Private——到 GitHub 个人主页 **Packages** 中把 `midas-web` 与 `midas-worker` 的可见性一次性改为 **Public**，之后所有 VPS 均可免登录直拉。

---

## 3. 自动初始化历史与定时更新

`docker compose -f docker-compose.prod.yml up -d` 启动后，`worker` 常驻服务会**自动检测数据库里尚未落库的历史序列并补齐**（首次冷启动约 1–2 分钟），随后自动抓取最新日频与 LBMA 公开定盘价，无需手工灌库。

此后每天 `UTC 02:00`（北京时间 `10:00`）会自动增量更新。查看运行日志：

```bash
cd /opt/midas
docker compose -f docker-compose.prod.yml logs -f --tail=100 worker
docker compose -f docker-compose.prod.yml logs -f --tail=100 web
```

如遇某个外部源临时超时想手动重跑，可按需执行：

```bash
docker compose -f docker-compose.prod.yml run --rm worker history
docker compose -f docker-compose.prod.yml run --rm worker daily
```

---

## 4. 本地通过 SSH 隧道安全访问

在自己电脑终端执行（若本机 3100 端口已被 `Midas.cmd` 占用，把前面的 `3100:` 改为 `13100:`）：

```bash
ssh -N -L 13100:127.0.0.1:3100 <user>@<vps-ip>
```

在本地浏览器打开 `http://127.0.0.1:13100` 即可访问。

---

## 5. 5 秒升级与一键回滚

### 升级到最新版本

```bash
cd /opt/midas
# 建议先执行第 6 节备份
# 若 .env 锁定了具体版本（如 IMAGE_TAG=sha-xxxxxxx 或 v0.1.0），先改好 IMAGE_TAG；若填 main 则直接拉取
docker compose -f docker-compose.prod.yml pull
docker compose -f docker-compose.prod.yml up -d
curl -fsS http://127.0.0.1:3100/health
curl -fsS http://127.0.0.1:3100/ready
```

### 回滚到上一个版本

把 `.env` 中的 `IMAGE_TAG` 改回上一个 `sha-<7位>` 或 `vX.Y.Z`：

```bash
sed -i "s/^IMAGE_TAG=.*/IMAGE_TAG=<previous-tag>/" .env
docker compose -f docker-compose.prod.yml pull
docker compose -f docker-compose.prod.yml up -d
curl -fsS http://127.0.0.1:3100/ready
```

因为数据全部持久化在宿主机 `./data/postgres` 目录中，切换镜像版本或重建容器不会丢失任何数据。

---

## 6. 数据库备份与恢复

### 每日备份（建议配置 cron）

```bash
cd /opt/midas
docker compose -f docker-compose.prod.yml exec -T postgres sh -c \
  'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom' \
  > "/opt/midas/backups/midas-$(date -u +%F).dump"
```

建议保留 7 份日备、4 份周备、12 份月备，并定期同步到另一台机器或对象存储。

### 备份恢复

```bash
cd /opt/midas
docker compose -f docker-compose.prod.yml stop web worker
cat /opt/midas/backups/midas-YYYY-MM-DD.dump | \
  docker compose -f docker-compose.prod.yml exec -T postgres sh -c \
  'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists'
docker compose -f docker-compose.prod.yml up -d
curl -fsS http://127.0.0.1:3100/ready
```

---

## 附录：在本地或无 GHCR 环境下从源码构建

若需要从源码直接构建运行，仓库根目录仍保留了 [Dockerfile](../Dockerfile) 与 [docker-compose.yml](../docker-compose.yml)，克隆仓库配好 `.env` 后执行 `docker compose up -d --build` 即可。
