# Midas 金融工作台

[股市 / 黄金比率](http://127.0.0.1:3100/ratios/equity-gold) 在「资产大周期」模块内上下展示 Dow / Gold 和 S&P 500 / Gold 月度走势。顶栏菜单支持切换「经典浅色 / 暗夜终端 / 暖纸研报 / 琥珀黑金 / 黑白红绿」五种金融工作台显示模式并本地记忆。悬停查看比值、横轴高亮交易日及纵轴高亮比值。可拖框、滚轮缩放或拖动下方选区，点击「最大化」铺满当前工作区（收起左侧导航栏可进一步拓宽），点击「全屏」占满屏幕，按 Esc 返回。页面始终只读取本地 PostgreSQL。

## Windows 本地使用

已完成初始化和构建的工作目录可直接双击 `Midas.cmd`。保持终端运行，在浏览器访问上面的链接。关闭启动窗口后定时更新停止，数据库和原始报文保存在当前工作目录的 `.local`。请保留这个目录及 `apps/web/.env.local`，不要删除此 worktree 或上传其中的数据。

首次使用需要 Node.js 22.20+ 和 pnpm 9.15.9。Windows x64 开发机可在仓库根目录执行以下步骤。若 pnpm 启动器不可用，可将命令中的 `pnpm` 替换为 `npx.cmd --yes pnpm@9.15.9`。

```powershell
pnpm install --frozen-lockfile
node scripts/local-db.mjs
pnpm db:migrate
pnpm worker history
pnpm worker daily
pnpm build
.\Midas.cmd
```

本机 PostgreSQL 16 只监听 127.0.0.1:55432，首次启动生成随机凭据。退出应用后可用 `node scripts/local-db.mjs stop` 停库。使用已有的专用空 PostgreSQL 16 数据库时，跳过本地建库脚本。为迁移和 worker 设置 `DATABASE_URL`，为迁移和 Web 设置独立的 `READ_DATABASE_URL`（用户名 midas_reader）。迁移要求可建角色，已有角色需事先配置密码。分别启动 `pnpm start` 和 `pnpm worker schedule`，Web 环境只提供只读地址。

## 采集与口径

每个自然月取双方均有有效报价的最后一个交易日，按股指收盘点位除以同日美元现货金价。比值不标单位。当前月用最近可配对日期，更新后替换当月点。按来源标注的日期配对，不保证报价时刻同步。无有效配对的月份留空，禁止用上月价格或异日价格补齐。

- `pnpm worker history` 加载 [stevedata 道指](https://search.r-project.org/CRAN/refmans/stevedata/html/DJIA.html)、[Cboe SPX](https://cdn.cboe.com/api/global/us_indices/daily_prices/SPX_History.csv)、早期伦敦定盘与官方汇率、[英格兰银行伦敦金价 XUDLGPD](https://www.bankofengland.co.uk/statistics/details/further-details-about-gold-prices-against-us%24-data) 及 2017 年 6 月起的 [GoldBroker 商业现货历史](https://goldbroker.com/charts/gold-price)（关闭缺失值回填，仅填补英格兰银行停更至首个本地 LBMA 定盘日之间的空档）。道指与黄金的共同覆盖从 1954 年 3 月开始，标普从 1975 年 1 月开始。已有安装更新后请重跑迁移及历史任务。原库的回推、均价和期货记录保留，不参与计算。
- 1954 年 3 月 22 日至 1968 年 3 月 14 日取 [Fergal O’Connor, Daily GBP Gold Price 1919-68, Mendeley Data v2](https://data.mendeley.com/datasets/ddcsmwkfxw/2)（[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)），只截取[伦敦复市后](https://www.lbma.org.uk/alchemist/issue-95/after-the-war-is-over-the-london-gold-market-reopens-1954-1968)的定盘记录，除以 [BIS 同日每美元英镑数](https://data.bis.org/topics/XRU/BIS%2CWS_XRU%2C1.0/D.GB.GBP.A)换算。1968 年 4 月至 1979 年 9 月取 [GOLDAMGBD228NLBM 伦敦上午定盘存档](https://raw.githubusercontent.com/Jgallo-R/Clase4R4DS/master/GOLDAMGBD228NLBM.csv.txt)，已比对两份转载并校验摘要。此后至 2017 年 5 月用英格兰银行。早期股指与定盘的历史副本不等同于官方直供。
- `pnpm worker daily` 采集 2017 年起的 FRED [DJIA](https://fred.stlouisfed.org/series/DJIA)、[SP500](https://fred.stlouisfed.org/series/SP500) 以及 [LBMA 公开美元上午定盘价](https://www.lbma.org.uk/prices-and-data/lbma-precious-metal-prices)（通过本机 Chrome 读取公开图表与当日摘要，不访问登录区；可用 `BROWSER_CHANNEL` 指定浏览器通道，也可运行 `pnpm worker lbma` 单独更新）。自首个本地有效 LBMA 定盘日起仅按官方定盘配对，禁止回退商业现货，滚动窗口外的既有记录持久化保存在本地，长期停机期间保留缺口。商业报价与 LBMA 定盘可有差异，仅用于本地研究。
- `pnpm worker verify` 单独更新 Cboe，日更也会执行。FRED 最近 30 个有效交易日与 Cboe 完全一致，且有同日道指与金价时才补充尚未发布的标普尾部，已发布空值不补。
- 调度进程每天北京时间 10 点运行。启动时自动补齐尚未落库的历史序列，且若任一日频序列超过 24 小时未采集则自动补跑。源站滚动窗口有限，首次初始化或长期离线后需检查覆盖期。可手动重试，重复值不会新增观测版本。修订以本机实际采集时间记录，无法回推首次采集前的历史发布版本。
- 导入 UTF-8 文件的示例为 `pnpm worker csv "D:\data\gold.csv" gold D USD/oz my-gold`。使用绝对路径，依次指定资产（dow、sp、gold）、频率（Y、M、D）、单位（points 或 USD/oz）和来源标签。日期列 Date 使用 YYYY-MM-DD，月频和年频也可用 YYYY-MM 和 YYYY。数值列使用 Close、Price 或 Value。月线只接受有实际交易日期的 D 序列替代相应分量，请确保自选金价为美元现货。月、年频文件仍可入库。

## Linux VPS 部署

GitHub Actions 在合入 `main` 或推送 `v*` 标签时自动构建并发布 `linux/amd64` 成品镜像至 GHCR（`ghcr.io/yann976/midas-web` 与 `ghcr.io/yann976/midas-worker`，不含任何凭据或数据）。Linux VPS 使用 [docker-compose.prod.yml](./docker-compose.prod.yml) 零编译直拉成品运行，数据库持久化在宿主机 `./data/postgres`，密码仅存 VPS 本地 `.env`（`chmod 600`），Web 仅绑定 `127.0.0.1:3100`，提供 `/health` 与 `/ready` 探活接口。完整部署、SSH 隧道访问、5 秒升级回滚与备份恢复步骤见 [Linux VPS 部署手册](./docs/DEPLOY.md)。

## 验证

启动数据库并迁移后执行 `pnpm lint`、`pnpm typecheck`、`pnpm test` 和 `pnpm build`。测试使用合成数据，无需第三方接口。加载数据并启动应用后，运行 `node e2e/ratios.mjs` 在本机 Chrome 中核对实际图表、只读接口及交互。

[产品规划](./PLAN.md) · [技术架构](./docs/ARCHITECTURE.md) · [部署手册](./docs/DEPLOY.md) · [贡献指南](./CONTRIBUTING.md) · [开发流程](./docs/WORKFLOW.md)
