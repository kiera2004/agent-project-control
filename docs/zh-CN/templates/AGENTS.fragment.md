<!-- agent-project-control:start -->
## Agent Project Control

执行项目任务前，先运行 `agent-control doctor` 和 `agent-control takeover`。只能依据已登记的 Work Item 工作，默认只读取其 `contextRefs`。

- 写执行需要隔离分支、worktree 和已记录的基线提交。
- 执行者必须遵守 `allowedPaths`，且不得写入 Controller Decision 或 Execution Registry。
- Controller 在接受工作前独立收集 Git 与测试证据。
- 测试失败、边界违规、无效隔离和虚假完成声明都会阻止接受。
- 项目控制文件存储在 `__CONTROL_DIR__/` 中。
<!-- agent-project-control:end -->
