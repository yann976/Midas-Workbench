# 贡献指南

本项目采用「轻量 trunk-based + PR + CI」的协作方式。即使目前只有一个人开发，也按多人协作的标准执行。

## 核心规则

1. `main` 永远可发布，不直接提交。
2. 一个任务一个短分支，寿命不超过 2–3 天。
3. 所有改动通过 PR 合入 `main`。
4. CI 必须通过；PR 必须自查。
5. 合并使用 **Squash and merge**。
6. 合并后删除分支，并更新本地 `main`。

## 分支命名

| 类型 | 格式 | 示例 |
|---|---|---|
| 功能 | `feat/<issue>-<slug>` | `feat/12-health-endpoint` |
| 修复 | `fix/<issue>-<slug>` | `fix/34-quote-timeout` |
| 文档 | `docs/<slug>` | `docs/workflow` |
| 重构 | `refactor/<slug>` | `refactor/data-adapter` |
| 测试 | `test/<slug>` | `test/series-transform` |
| 杂项 | `chore/<slug>` | `chore/ci-setup` |

## 提交规范

使用 Conventional Commits：

```
feat(web): add health endpoint
fix(data): handle empty observation
docs: add workflow guide
chore(ci): cache pnpm store
```

- 一条提交只做一件事。
- 说明「为什么」，不要只写「改了什么」。
- 不提交密钥、`.env`、构建产物、调试代码。

## PR 规范

- 标题与提交信息同格式。
- 正文说明：改了什么、怎么验证、风险、关联 Issue（`Closes #12`）。
- 一个 PR 只做一个任务；超过 400 行考虑拆分。
- UI 改动附截图。
- 未完成用 Draft PR。

## 合并规范

- 只允许 **Squash and merge**。
- CI 未通过不合并。
- 合并后删除远程分支。
- 本地更新：

```bash
git -C <主工作目录> pull --ff-only
```

## 本地检查

在 push 前运行项目已有的检查：

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

没有的脚本跳过，不要为了通过检查而删除测试或降低标准。

## 完成定义（Definition of Done）

- [ ] 验收标准全部满足
- [ ] 本地检查通过
- [ ] CI 通过
- [ ] 自查 diff，无密钥/调试代码/无关改动
- [ ] 文档或 `PLAN.md` 已同步（如有必要）
- [ ] 已合并并清理分支

## 新手提示

- 「提交」= `commit`；「上传」= `commit` + `push`；「合并」= `merge`。
- 不确定时先问，不要 force push 或改写已推送的历史。
- 详细流程见 [docs/WORKFLOW.md](docs/WORKFLOW.md)。

## 规格管理

遵循[项目原则](docs/CONSTITUTION.md)和[规格流程](docs/WORKFLOW.md#openspec)。新增能力、业务规则或接口变化使用 OpenSpec。纯文档、无行为变化的重构和恢复既有规格的小修复可直接走 Issue 与 PR。PR 写明变更名、场景验证结果或免写规格原因。
