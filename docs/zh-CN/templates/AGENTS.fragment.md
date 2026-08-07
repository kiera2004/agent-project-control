<!-- agent-project-control:start -->
## Agent Project Control

执行项目任务前，先运行 `agent-control doctor` 和 `agent-control takeover`。只能依据已登记的 Work Item 工作，默认只读取其 `contextRefs`，并解析其治理 profile。缺少 profile 设置时使用 Standard；Enterprise 不受支持。

- Minimal 仅用于一个 Agent、一个写入者进行边界明确的低风险工作。使用 Work Item begin/finish 且不得虚构 Execution；没有记录验证时，可信等级保持 `unverified`。
- 多个/并行写入者、依赖、路径不确定或高风险、detached 分支、基线不可归因或变化、检查失败、边界违规和策略漂移，都要求 Standard 或在推进状态前停止。
- Standard 写 Execution 需要隔离分支、worktree、已记录的基线提交和登记时的不可变策略快照。
- 执行者必须遵守 `allowedPaths`，且不得写入 Controller Decision 或 Execution Registry。
- Controller 在接受工作前独立收集 Git 与测试证据。
- 测试失败、边界违规、无效隔离和虚假完成声明都会阻止接受。
- 项目控制文件存储在 `__CONTROL_DIR__/` 中。
<!-- agent-project-control:end -->
