## Why

[Issue #11](https://github.com/yann976/Midas-Workbench/issues/11) 验收发现双图过窄，原放大按钮只切换布局，历史覆盖和最新可比日不易核对。需要让读者在同一张图上查看长周期和局部变化，并辨认数据来源和缺失原因。

## What Changes

提供长周期图、时间导航、全屏操作与可追溯的覆盖补充。保留本地只读查询、CSV、外部对照及不静默补值原则。不扩充其他指标。

## Capabilities

### New Capabilities

无。

### Modified Capabilities

- `equity-gold-ratio`：长周期交互与数据覆盖核对。

## Impact

涉及采集源、比率读取、图表及浏览器测试，增量数据仅写本地库。
