<!-- agent-project-control:start -->
## Agent Project Control

Before project execution, run `agent-control doctor` and `agent-control takeover`. Work only from a registered Work Item and read only its `contextRefs` by default.

- A write execution requires an isolated branch, worktree, and recorded base commit.
- Executors must stay within `allowedPaths` and must not write Controller decisions or the execution registry.
- The Controller independently collects Git and test evidence before accepting work.
- Failed tests, boundary violations, invalid isolation, and false completion claims block acceptance.
- Project control files are stored in `.agent-control/`.
<!-- agent-project-control:end -->

# Agent Project Control 协作规则

本仓库由一个活动 Controller 管理。开始任务前先运行 `agent-control doctor` 与 `agent-control takeover`，然后只读取当前 Work Item 的 `contextRefs`。

- 没有 Work Item 时不得直接修改产品代码。
- 一个执行实例只绑定一个 Work Item；sub-agent 不得写 `.agent-control/execution-registry.json` 或 Controller Decision。
- 写执行必须使用独立 `codex/` 分支、独立 worktree 和登记的 `baseCommit`，并且只能修改 `allowedPaths`。
- Controller 从 Git 和登记测试收集机器证据；冲突时以机器事实为准。
- 测试失败、越界修改、无效提交、错误基线或脏 worktree 均禁止接受。
- 不自动 merge、push、强制删除分支或 worktree，也不清理用户工作区。

标准交接必须包含：Work Item、实现状态、分支与提交、修改文件、验收标准逐项结果、运行测试、Schema/数据迁移、遗留问题、风险与回退、建议下一步。

