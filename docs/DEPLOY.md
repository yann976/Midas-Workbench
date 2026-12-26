# Linux VPS 部署与运维手册

本文说明如何在 **staging（测试 VPS）** 与 **production（正式 VPS）** 上使用 Docker Compose 部署 Midas。两台机器互不共享数据库与凭据。

> **安全边界**：当前版本不含用户登录模块，`docker-compose.yml` 强制将 Web 仅绑定到宿主机 `127.0.0.1:${WEB_PORT:-3100}`，PostgreSQL 仅存在于 Docker 内部网络。**在未接入单用户认证前，请勿把端口改为 `0.0.0.0` 或直接暴露到公网。**

---

## 1. 服务器前置要求

- Linux（`amd64` 或 `arm64`，建议 Ubuntu 22.04/24.04 或 Debian 12）
- 配置建议：staging 至少 `2C2G`，production 建议 `2C4G` 起（定时采集 LBMA 时会短暂拉起无头 Chromium）
- 已安装 `git`、`docker` 与 `docker compose`（v2 插件）
- SSH 仅允许密钥登录，防火墙仅开放必要端口（如 22）

---

## 2. 首次部署（staging 与 production 步骤相同）

以 staging 为例（production 对应目录 `/srv/midas/production`，且只检出发布 tag 如 `v0.1.0`）：

```bash
# 1) 准备目录并拉取代码
sudo mkdir -p /srv/midas/staging
sudo chown "$USER:$USER" /srv/midas/staging
git clone https://github.com/yann976/Midas-Workbench.git /srv/midas/staging
cd /srv/midas/staging

# 2) 生成独立凭据并收紧权限（密码使用纯十六进制避免 URL 转义问题）
cp .env.example .env
sed -i "s/replace-with-strong-hex-password/$(openssl rand -hex 24)/" .env
sed -i "s/replace-with-another-strong-hex-password/$(openssl rand -hex 24)/" .env
chmod 600 .env

# 3) 构建镜像并启动（自动先跑 postgres 健康检查 -> migrate 迁移 -> 启动 web 与 worker）
IMAGE_TAG="sha-$(git rev-parse --short HEAD)"
sed -i "s/^IMAGE_TAG=.*/IMAGE_TAG=${IMAGE_TAG}/" .env
docker compose build
docker compose up -d

# 4) 验证探活（应均返回 HTTP 200）
curl -fsS http://127.0.0.1:3100/health
curl -fsS http://127.0.0.1:3100/ready
```

---

## 3. 自动初始化历史与定时更新

`docker compose up -d` 启动后，`worker` 常驻服务会**自动检测数据库里尚未入库的历史序列并补齐**（首次冷启动约 1–2 分钟），随后自动抓取最新日频与 LBMA 公开定盘价，无需手工执行初始化命令。

此后每天 `UTC 02:00`（北京时间 `10:00`）会自动增量更新。查看后台进度与日志：

```bash
cd /srv/midas/staging
docker compose logs -f --tail=100 worker
docker compose logs -f --tail=100 web
```

如遇某个外部源临时超时想立刻手动重跑，也可按需执行：

```bash
docker compose run --rm worker history
docker compose run --rm worker daily
```

---

## 4. 本地通过 SSH 隧道安全访问

因为 Web 仅监听 VPS 本机 `127.0.0.1:3100`，在你自己的电脑终端执行：

```bash
ssh -N -L 3100:127.0.0.1:3100 <user>@<vps-ip>
```

保持该终端运行，在本地浏览器打开 `http://127.0.0.1:3100`（自动跳转到 `/ratios/equity-gold`）即可访问。若本地 3100 端口已被占用，可改为 `-L 13100:127.0.0.1:3100` 后访问 `http://127.0.0.1:13100`。

---

## 5. 升级发布与回滚

### 升级（建议先在 staging 验收再发 production）

```bash
cd /srv/midas/staging
# 先备份数据库（见第 6 节）
git pull --ff-only
NEW_TAG="sha-$(git rev-parse --short HEAD)"
sed -i "s/^IMAGE_TAG=.*/IMAGE_TAG=${NEW_TAG}/" .env
docker compose build
docker compose up -d
curl -fsS http://127.0.0.1:3100/health
curl -fsS http://127.0.0.1:3100/ready
```

`docker compose up -d` 会自动重跑幂等的 `migrate` 服务并重启 `web` 与 `worker`。

### 回滚到上一个镜像标签

因为每次构建都保留了带 `IMAGE_TAG` 的本地镜像，回滚只需把 `.env` 里的 `IMAGE_TAG` 改回上一个 `sha-<7位>` 或 `vX.Y.Z`：

```bash
sed -i "s/^IMAGE_TAG=.*/IMAGE_TAG=<previous-tag>/" .env
docker compose up -d --no-build
curl -fsS http://127.0.0.1:3100/health
curl -fsS http://127.0.0.1:3100/ready
```

---

## 6. 数据库备份与恢复演练

### 每日备份（建议配置 cron）

```bash
mkdir -p /srv/midas/backups
cd /srv/midas/production
docker compose exec -T postgres sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom' \
  > "/srv/midas/backups/midas-$(date -u +%F).dump"
```

建议按 [ARCHITECTURE.md](./ARCHITECTURE.md) 保留 7 份日备、4 份周备、12 份月备，并定期同步到另一台机器或对象存储。

### 在 staging 演练恢复

```bash
cd /srv/midas/staging
docker compose stop web worker
cat /srv/midas/backups/midas-YYYY-MM-DD.dump | \
  docker compose exec -T postgres sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists'
docker compose up -d
curl -fsS http://127.0.0.1:3100/ready
```
