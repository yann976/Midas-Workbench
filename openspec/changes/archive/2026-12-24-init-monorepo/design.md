## Context

PLAN.md §5.4 描述目标目录，#3 限定首批四个包。

## Goals / Non-Goals

统一本地与 CI 检查入口。暂不启动应用或数据库。

## Decisions

- 沿用 CI 的 Node 22，最低版本 22.20.0 与 OpenSpec 一致。根 `packageManager` 固定 pnpm 9.15.9，CI 读取该字段并按提交的锁文件安装。
- 根目录共享 TypeScript 5.9 严格配置和 ESLint 10 推荐规则，推迟 `packages/config`。每包使用空模块作为初始检查输入，避免添加运行时依赖。
- 根脚本通过 Turbo 调用各包的 ESLint 和 `tsc --noEmit`。两份共享配置参与缓存计算，修改规则后重新检查。PR 必跑两项检查，保留后续测试和构建脚本入口。

## Risks / Trade-offs

漏配脚本可能使检查空跑。核对 Turbo 任务列表覆盖全部四包。
