## Context

[Macrotrends](https://www.macrotrends.net/1378/dow-to-gold-ratio-100-year-historical-chart) 用于长周期参照。既有英格兰银行段始于 1979 年 10 月。道指真实历史上限受系列起点约束。

## Goals / Non-Goals

扩展同日可验证的历史，保留单位和缺值规则，不从限制下载的网页提取数据。

## Decisions

- 优先使用指数编制机构、央行、交易所及国际机构提供的实际报价，按交易日交集决定最长可用周期。在图下注明档案的保存方及原始出处，不能把转载称为官方直连。
- [伦敦金市复市](https://www.lbma.org.uk/alchemist/issue-95/after-the-war-is-over-the-london-gold-market-reopens-1954-1968)后至 1968-03-14 采用 [O’Connor 伦敦定盘档案 v2](https://data.mendeley.com/datasets/ddcsmwkfxw/2)（CC BY 4.0，截取复市区间）和 [BIS D.GB.GBP.A](https://data.bis.org/topics/XRU/BIS%2CWS_XRU%2C1.0/D.GB.GBP.A) 每美元英镑数。ZIP 原件按 Base64 保存，分开记录 GBP/oz 与 GBP/USD。英镑金价除以当日汇率得美元金价，三方任一缺失即跳过当日。不向前延用固定记账价。
- 1968 年 4 月至 1979 年 9 月使用 [GOLDAMGBD228NLBM 历史存档](https://raw.githubusercontent.com/Jgallo-R/Clase4R4DS/master/GOLDAMGBD228NLBM.csv.txt)。与[另一份独立保存的文件](https://raw.githubusercontent.com/theghostphantom/quantitative-finance/master/gold.daily.prices.csv) 对照，规范化的 3000 行全部匹配，其中 85 行缺失。两文件属于同一报价序列，不能视为两个独立报价源。校验规范化内容摘要，若变更则需复核，保留旧版本。
- 限定实际交集，道指可从 1954 年 3 月配对，Cboe 标普数据从 1975 年 1 月起。分段独立入库，保留原图日期与来源标签。

- 每日由 worker 使用本机 Chrome 读取 [LBMA 公开图表](https://www.lbma.org.uk/prices-and-data/lbma-precious-metal-prices) 已公开的美元上午定盘价。仅使用公开窗口，不访问登录区或未公开数据。为防止锁定记录、非美元错列和重复日期污染序列，校验标志、价格及最新 USD 与当天公开摘要的一致性。仅本地研究，不转发原始资料。
- 英格兰银行停止发布后到 LBMA 首个本地可用日之前，缺少官方连续下载的区间仍用原有 GoldBroker 现货历史并标明商业来源。自首条官方记录起禁止回退至商业报价，滚动窗口外的原值持久化，长期停机无数据时保留缺口。

## Risks / Trade-offs

历史转载可能失效或修订。首次缺少历史输入时不生成整段虚假的空白价格，原有数据继续可读。
