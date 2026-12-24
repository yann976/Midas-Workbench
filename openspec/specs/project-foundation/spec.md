# project-foundation Specification

## Purpose

让开发者从干净的仓库副本安装四个工作区，在本地和持续集成环境中运行相同的静态检查，并能根据错误位置定位未通过检查的源码。

## Requirements

### Requirement: 四包工作区
工程 MUST 支持从仓库根目录安装四个工作区。

#### Scenario: 干净检出
- **WHEN** 开发者运行 pnpm install --frozen-lockfile
- **THEN** 安装成功且子包为 apps/web、apps/worker、packages/db、packages/shared

### Requirement: 统一静态检查
根目录 SHALL 提供覆盖四包的 lint 和 typecheck，失败时返回非零退出码。

#### Scenario: 基线检查
- **WHEN** 对初始骨架运行 pnpm lint 和 pnpm typecheck
- **THEN** 两项检查均覆盖四包且成功，PR 的 CI 执行相同检查

#### Scenario: 类型错误
- **WHEN** 在 shared 源码中引入类型错误并运行 pnpm typecheck
- **THEN** 命令失败并指出错误位置
