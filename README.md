# Midas 金融工作台

[股市 / 黄金比率](http://127.0.0.1:3100/ratios/equity-gold) 提供 Dow / Gold 和 S&P 500 / Gold 月线。选择一个指标，悬停查看比值和横轴上高亮的交易日。可拖框、滚轮缩放或拖动下方选区，点击「全屏」放大，按 Esc 返回。刷新只重新查询本地 PostgreSQL。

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

- `pnpm worker history` 加载 [stevedata 道指](https://search.r-project.org/CRAN/refmans/stevedata/html/DJIA.html)、[Cboe SPX](https://cdn.cboe.com/api/global/us_indices/daily_prices/SPX_History.csv) 与[英格兰银行伦敦金价 XUDLGPD](https://www.bankofengland.co.uk/statistics/details/further-details-about-gold-prices-against-us%24-data)。按英格兰银行日观测说明，主图从 1979 年 10 月开始，历史金价用至 2017 年 5 月。原库的回推、均价和期货记录保留，不参与计算。
- `pnpm worker daily` 采集 2017 年起的 FRED [DJIA](https://fred.stlouisfed.org/series/DJIA) 和 [SP500](https://fred.stlouisfed.org/series/SP500)。2017 年 6 月起黄金使用 [GoldBroker 美元现货](https://goldbroker.com/charts/gold-price) 的收盘字段，关闭缺失值回填。该商业报价与 LBMA 定盘可有差异，适用于本地研究。
- `pnpm worker verify` 单独更新 Cboe，日更也会执行。FRED 最近 30 个有效交易日与 Cboe 完全一致，且有同日道指与金价时才补充尚未发布的标普尾部，已发布空值不补。
- 调度进程每天北京时间 10 点运行。启动时若任一日频序列超过 24 小时未采集则补跑。源站滚动窗口有限，首次初始化或长期离线后需检查覆盖期。可手动重试，重复值不会新增观测版本。修订以本机实际采集时间记录，无法回推首次采集前的历史发布版本。
- 导入 UTF-8 文件的示例为 `pnpm worker csv "D:\data\gold.csv" gold D USD/oz my-gold`。使用绝对路径，依次指定资产（dow、sp、gold）、频率（Y、M、D）、单位（points 或 USD/oz）和来源标签。日期列 Date 使用 YYYY-MM-DD，月频和年频也可用 YYYY-MM 和 YYYY。数值列使用 Close、Price 或 Value。月线只接受有实际交易日期的 D 序列替代相应分量，请确保自选金价为美元现货。月、年频文件仍可入库。

## 验证

启动数据库并迁移后执行 `pnpm lint`、`pnpm typecheck`、`pnpm test` 和 `pnpm build`。测试使用合成数据，无需第三方接口。加载数据并启动应用后，运行 `node e2e/ratios.mjs` 在本机 Chrome 中核对实际图表、只读接口及离线降级。

[产品规划](./PLAN.md) · [技术架构](./docs/ARCHITECTURE.md) · [贡献指南](./CONTRIBUTING.md) · [开发流程](./docs/WORKFLOW.md)
