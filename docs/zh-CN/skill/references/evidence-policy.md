# Evidence 策略

机器事实与人或 Agent 声明冲突时，始终以机器事实为准。交付状态和可信等级相互独立：没有记录验证的已实现工作仍保持 `unverified`。

Minimal 始终记录起始分支/HEAD 和脏基线，并在 finish 时展示实际变更文件与最终脏状态。它执行 `allowedPaths` 和 `forbiddenPaths` 检查。符合资格的成功路径既不创建 Execution，也不创建完整 Standard Evidence。可选且已记录的通过检查可以支持相应可信等级；Agent 文字声明、文件存在或交付状态推进都不能支持。基线不可归因或变化、detached 分支、边界违规、检查失败或新升级触发条件会让 Minimal 在推进状态或可信等级前停止，并保留失败事实。

Standard Evidence 包含两个独立部分：从 Git、worktree 和已登记测试收集的机器事实，以及包含声明的执行者报告。接受前必须确认：记录的提交存在；基线关系与模式匹配；预期写 worktree 存在且干净；实际变更文件不越界；只读 Execution 相对准确基线没有变更；每条必需测试均有记录且退出码为零。

以下情况阻止 Standard 接受：证据缺失、虚假或不匹配的变更文件声明、测试失败或缺失、边界违规、禁止路径、提交或基线不匹配、脏隔离、只读变更或策略漂移。`inspect` 是基于机器的辅助评估；Controller 仍须独立记录且只记录一个决定。登记时的不可变策略快照决定该尝试的检查，不会被当前 profile 定义替换。绝不单凭文字推断完成。

收集只读 Execution 时，Controller 只显式提供绑定的 Work Item 和 Execution Registry 路径，包括相应的 `.bak` 和 `.lock` 文件。这些 Controller 持久化文件与执行者变更证据分离；控制目录其余部分仍然可见，且准确 HEAD/基线匹配仍然适用。写 Execution 不应用此过滤。
