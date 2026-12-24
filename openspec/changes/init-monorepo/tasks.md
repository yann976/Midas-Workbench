## 1. 工作区
- [ ] 1.1 创建四包、pnpm workspace、Turbo 和共享 TypeScript 配置
- [ ] 1.2 运行 pnpm install，提交锁文件并在干净环境验证冻结安装

## 2. 静态检查
- [ ] 2.1 配置各包及根脚本，核对 Turbo 任务覆盖四包
- [ ] 2.2 临时引入类型错误验证失败路径并撤销测试改动
- [ ] 2.3 运行 pnpm lint 和 pnpm typecheck，核对 PR 工作流执行两项检查
