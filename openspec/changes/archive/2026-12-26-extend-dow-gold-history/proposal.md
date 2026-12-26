## Why

[Issue #11](https://github.com/yann976/Midas-Workbench/issues/11) 当前月线仅从 1979 年 10 月起。需要扩大 Dow / Gold 可核实的历史范围。[道指首发于 1896 年 5 月](https://www.spglobal.com/spdji/en/education/article/130-years-of-stewardship-the-evolution-of-the-dow/)，150 年无法全部由已发布的道指构成。

## What Changes

取消固定年限要求，优先取官方可核实的最长序列，其次选国际权威机构发布。补入经核验的英镑及美元伦敦定盘记录和官方同日汇率，保留每月最后一个共同交易日。每日任务优先使用 LBMA 公开窗口，按来源分段标注。禁止把其他指数伪装成道指、回推数据或用均价代替月末。

## Capabilities

### New Capabilities

无。

### Modified Capabilities

- `equity-gold-ratio` 扩展月末配对的历史来源和覆盖。

## Impact

涉及数据库原始单位、历史任务、只读接口、图下来源说明、时间范围及测试。原始数据留在本地，不绕过付费下载或访问限制。
