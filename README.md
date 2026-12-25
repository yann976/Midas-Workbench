# Midas 金融工作台

首个本地版本提供道琼斯 / 黄金、标普 500 / 黄金两张交互图。查看 [股市 / 黄金比率](http://127.0.0.1:3100/ratios/equity-gold) 可切换时间范围、对数轴及外部参照。Web 只读 PostgreSQL，点击刷新会重新查询本地库。

默认展示最近 100 年，采用对数右轴。点「全部」查看最早记录，点右上角「全屏」放大任一图，按 Esc 返回。可在曲线上横向拖框、滚轮缩放、输入日期或拖动底部选区。点「事件」隐藏或显示历史标记。展开「核对区间数据」可查最近 60 期的股指、金价、来源与缺值。

## Windows 本地使用

已完成初始化和构建的工作目录可直接双击 `Midas.cmd`。保持终端运行，在浏览器访问上面的链接。关闭启动窗口后定时更新停止，数据库和原始报文保存在当前工作目录的 `.local`。请保留这个目录及 `apps/web/.env.local`，不要删除此 worktree 或上传其中的数据。

首次使用需要 Node.js 22.20+ 和 pnpm 9.15.9。Windows x64 开发机可在仓库根目录执行以下步骤。若 pnpm 启动器不可用，可将命令中的 `pnpm` 替换为 `npx.cmd --yes pnpm@9.15.9`。

```powershell
pnpm install --frozen-lockfile
node scripts/local-db.mjs
pnpm db:migrate
pnpm worker history
pnpm worker backcast
pnpm worker daily
pnpm build
.\Midas.cmd
```

本机 PostgreSQL 16 只监听 127.0.0.1:55432，首次启动生成随机凭据。退出应用后可用 `node scripts/local-db.mjs stop` 停库。使用已有的专用空 PostgreSQL 16 数据库时，跳过本地建库脚本。为迁移和 worker 设置 `DATABASE_URL`，为迁移和 Web 设置独立的 `READ_DATABASE_URL`（用户名 midas_reader）。迁移要求可建角色，已有角色需事先配置密码。分别启动 `pnpm start` 和 `pnpm worker schedule`，Web 环境只提供只读地址。

## 采集与口径

- `pnpm worker history` 获取 [stevedata 道指](https://search.r-project.org/CRAN/refmans/stevedata/html/DJIA.html)、[Shiller 标普历史序列](https://datahub.io/core/s-and-p-500) 和 [历史金价](https://datahub.io/core/gold-prices)。道指年均段从 1897 年开始，标普早期为前身序列。1960 年前按年均值相除，之后至 2016 年按月均值相除。
- `pnpm worker backcast` 可单独补充 1792 至 1896 年的年度参照，采用[历史股市回推年末表](https://de.wikipedia.org/wiki/Dow_Jones_Industrial_Average#J%C3%A4hrliche_Entwicklung)和 [OnlyGold 年末金价](https://onlygold.com/gold-prices/historical-gold-prices/)。阴影段按年末值相除，包含回推估计，不能作为当时公布的道指记录。若首个来源不可达，支持 `pnpm worker backcast "D:\data\dow-annual.txt"`，使用同一年度表的 UTF-8 摘录，保留年份、空格和德式小数逗号的年末点位。两表齐备后才显示该段。
- `pnpm worker daily` 读取 FRED 的 [DJIA](https://fred.stlouisfed.org/series/DJIA)、[SP500](https://fred.stlouisfed.org/series/SP500) 和新浪财经 GC。2017 年起按同日收盘相除。期货连续报价可能受换月影响，与现货及交易所结算价有差异。缺失日期不补值，两图最新可比日期可能不同。只供本机研究，不能据此推断数据再分发权。
- 日更同时采集 [Cboe SPX](https://cdn.cboe.com/api/global/us_indices/daily_prices/SPX_History.csv)，也可单独运行 `pnpm worker verify`。仅在最近 30 个有效交易日与 FRED 完全一致，且同日道指和黄金均有收盘数据时，才补充 FRED 尚未发布的工作日。FRED 发布后优先使用主源。已发布的空值、休市及本地 CSV 不补。
- 调度进程每天北京时间 10 点运行。启动时若任一日频序列超过 24 小时未采集则补跑。源站滚动窗口有限，首次初始化或长期离线后需检查覆盖期。可手动重试，重复值不会新增观测版本。修订以本机实际采集时间记录，无法回推首次采集前的历史发布版本。
- 导入 UTF-8 文件的示例为 `pnpm worker csv "D:\data\gold.csv" gold M USD/oz my-gold`。使用绝对路径，依次指定资产（dow、sp、gold）、频率（Y、M、D）、单位（points 或 USD/oz）和来源标签。日期列 Date 使用 YYYY-MM-DD，月频和年频也可用 YYYY-MM 和 YYYY。数值列使用 Close、Price 或 Value。导入后可以在页面选择该序列替代同频段对应分量，缺口不回填。

## 验证

启动数据库并迁移后执行 `pnpm lint`、`pnpm typecheck`、`pnpm test` 和 `pnpm build`。测试使用合成数据，无需第三方接口。加载数据并启动应用后，运行 `node e2e/ratios.mjs` 在本机 Chrome 中核对实际图表、只读接口及离线降级。

[产品规划](./PLAN.md) · [技术架构](./docs/ARCHITECTURE.md) · [贡献指南](./CONTRIBUTING.md) · [开发流程](./docs/WORKFLOW.md)
