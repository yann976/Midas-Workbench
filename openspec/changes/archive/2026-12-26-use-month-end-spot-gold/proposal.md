## Why

[Issue #11](https://github.com/yann976/Midas-Workbench/issues/11) 的现有图混用期货、年度回推及月均价，无法回答月末同日股指与现货黄金的比值。

## What Changes

- 两项指标各用一条月线，每月取最近共同交易日，当前月滚动更新。保留原始资料，不在图中拼接期货、回推或均价。
- 比率不标单位，突出横轴日期并在图下注明来源，移除统计与明细。

## Capabilities

### New Capabilities

无。

### Modified Capabilities

- `equity-gold-ratio` 调整数据源、配对、标签与页面布局。

## Impact

涉及采集、共享计算、只读查询和图表。保留本地原始记录和外部参照入口。排除其他指标、行情再分发和跨日填值。
