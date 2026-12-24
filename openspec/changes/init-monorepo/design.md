## Context

PLAN.md §5.4 描述目标目录，#3 限定首批四个包。

## Goals / Non-Goals

统一本地与 CI 检查入口。暂不启动应用或数据库。

## Decisions

沿用 CI 的 pnpm 9，提交锁文件。共享配置先放根目录，推迟 packages/config。根脚本通过 Turbo 调用各包脚本。

## Risks / Trade-offs

漏配脚本可能使检查空跑。核对 Turbo 任务列表覆盖全部四包。
