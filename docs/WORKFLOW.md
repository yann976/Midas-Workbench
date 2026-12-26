# 开发流程（新手版）

这份文档解释「一个任务从开始到合并」的完整过程。命令和 GitHub 操作都以本项目为例。

## 角色分工

| 角色 | 负责什么 |
|---|---|
| 你 | 定目标、定验收标准、做最终验收 |
| Agent | 写代码、跑检查、解释改动 |
| Orca | 管理 worktree、终端、会话 |
| Git / GitHub | 存档、备份、PR 记录 |

你不需要会写代码，但需要能判断「这个结果是不是我要的」。

## 一个任务的完整流程

### 1. 建 Issue

在 GitHub 新建 Issue，用任务模板填写：

- 目标
- 验收标准
- 不做什么
- 所属里程碑

Issue 编号就是分支名里的编号，例如 `#12`。

### 2. 从 main 建分支

```bash
git switch -c feat/12-health-endpoint main
```

如果使用 Orca worktree，优先在对应 worktree 里操作，不要在主目录开发。

### 3. 让 agent 干活

给 agent 的信息至少包含：

```text
目标：<Issue 目标>
验收：<Issue 验收标准>
范围：只改 <目录/模块>
约束：先读 PLAN.md 和 CONTRIBUTING.md；不要新增依赖除非先问
流程：先给 3-5 行计划，等我确认再改代码
```

### 4. 本地验收

- 运行项目，自己点一遍
- 看终端和浏览器控制台有没有报错
- 检查数据/页面/接口是否符合验收标准

### 5. 提交前检查

```bash
git status
git diff
pnpm lint
pnpm typecheck
pnpm test
```

缺哪个脚本就跳过哪个，不要伪造通过。

### 6. 提交并推送

```bash
git add <相关文件>
git commit -m "feat(web): add health endpoint"
git push -u origin HEAD
```

### 7. 开 PR

```bash
gh pr create --fill
```

或在 Orca 里点 **Create PR**。PR 正文要写：

- 改了什么
- 怎么验证
- 风险
- `Closes #12`

### 8. 等 CI

```bash
gh pr checks
```

- 绿色 → 继续
- 红色 → 看失败日志，修复后重新 push
- 没有 CI → 明确记录「本次未自动检查」

### 9. 自查并合并

先看一遍 `Files changed`，然后：

```bash
gh pr merge --squash --delete-branch
```

### 10. 更新本地 main（切勿在本地合并进 main）

```bash
git -C D:/Projects/Midas-Workbench pull --ff-only
```

- **本地 `main` 只做 `git pull --ff-only` 单向同步**，绝不在本地把功能分支直接合并进 `main`。
- 合并完成后远程分支会自动删除；若当前开发 worktree（如 `walleye`）保留了 `.local/` 本地数据库，**不要删除该目录**，等下个任务从最新 `main` 切出新分支后，再执行 `git branch -D <旧本地分支>` 清理即可。

### 11. 生产 VPS 升级（5 秒拉取新镜像）

合入 `main` 后，GitHub Actions 的 `Release Images` 会自动发布最新成品镜像到 GHCR（在仓库 **Actions** 页签确认绿灯）。随后在生产 VPS 上拉取即可（无需拉源码或编译）：

```bash
cd /opt/midas
docker compose -f docker-compose.prod.yml pull && docker compose -f docker-compose.prod.yml up -d
curl -fsS http://127.0.0.1:3100/ready
```

完整部署、备份与回滚见 [docs/DEPLOY.md](./DEPLOY.md)。

## 怎么验收（不需要懂代码）

每次只问五个问题：

1. 能打开吗？
2. 结果对吗？
3. 报错吗？
4. 重启后还在吗？
5. 改动干净吗？

有一项不过，就停下来修，不要进入下一个任务。

## 常见问题

### PR 显示「没有可比较的内容」

说明分支已经合并过，或者和 `main` 没有差异。不要再开 PR。

### 合并后本地 main 还是旧的

PR 合并发生在 GitHub 上，本地需要 `git pull`。

### 可以本地合并吗？

可以，但只建议用于文档、错别字等极小改动。正式功能走 PR。

### 删除 worktree 前要注意什么？

必须先提交并推送，且确认分支已合并。有未提交改动时不要删。

### CI 一直失败怎么办？

先看 `gh run view --log-failed`，把失败日志贴给 agent，让它解释原因再修，不要盲目改。

## 一句话总结

> 建 Issue → 从 `main` 切短分支 → 开发与验收 → 归档规格 → 提 PR 等 CI 绿 → Squash 合并并删远程分支 → 主目录 `pull main` → 等镜像发布后 VPS 5 秒拉新镜像。

## OpenSpec

使用 Node.js 22.20+，运行 `npm install -g @fission-ai/openspec@2.4.2`。项目技能已入库，无需重复初始化。升级时同步 CI 版本。

1. 读取 Issue 和 openspec/specs 相关规格，运行 `openspec list` 检查已有变更。
2. Codex 用 `$openspec-propose`，Claude Code 和 OpenCode 用 `/openspec-propose`。也可运行 `openspec new change <name>`，按 `openspec instructions proposal --change <name>` 提示逐项编写。
3. 在 openspec/changes/ 对应目录记录动机与边界、增量需求与场景、技术设计和任务。Issue 跟踪交付，tasks.md 跟踪实施。先澄清影响验收的歧义。
4. 对活动变更运行 `openspec status --change <name>` 和 `openspec instructions apply --change <name>`，按场景测试、实施并记录结果。已完成的示例见 [Issue #3 的归档](../openspec/changes/archive/2026-12-24-init-monorepo/)。
5. 提交前执行以下检查和项目测试。CI 检查规格结构与归档任务，评审人核对实际行为。

```sh
openspec validate --all --strict --no-interactive
openspec validate --archived --strict --no-interactive
```

6. 仅提案或部分实现保留活动变更。**所有功能与细节最终定稿并通过验收后**，再在交付分支运行 `openspec archive <name>`，检查现行规格合并结果并重跑校验，随实现提交 PR（避免归档后再追加未进规格的行为改动）。并行修改同一能力时先对照最新 main 解决规格冲突。
