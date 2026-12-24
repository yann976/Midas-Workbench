## Why

Issue #3 需要可重复安装的工程骨架，目前 CI 跳过应用检查。

## What Changes

建立四个 TypeScript 工作区并接入 Turborepo。排除数据库连接、业务依赖、页面和认证。

## Capabilities

### New Capabilities

- `project-foundation`：工作区安装与统一静态检查。

### Modified Capabilities

无。

## Impact

涉及根配置、锁文件、四个包及现有 CI。
