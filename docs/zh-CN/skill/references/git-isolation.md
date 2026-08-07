# Git 隔离

通过 CLI 的统一 Git 事实层获取仓库根目录、分支、HEAD、提交是否存在、merge base、已更改和未跟踪文件、worktree 列表、worktree 分支、干净状态及基线关系。

对于每个写 Execution：

- 分派前记录准确的基线提交；
- 使用专用 worktree 和 `codex/` 分支；
- 确认 worktree 属于该分支，并始终处于已授权的执行范围内；
- 拒绝相互重叠的活动写入路径；
- 绝不将其他尝试的 worktree 复用为隐式隔离环境。

不得自动执行破坏性 reset 或 checkout、强制删除分支或 worktree、merge 或 push。提出集成或破坏性恢复时，停止并请求授权。保留脏工作区和不相关的用户工作。
