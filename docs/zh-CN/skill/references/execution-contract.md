# Execution 合同

一个 Execution 是针对一个 Work Item 的一次不可变尝试。工作开始前，使用模式、Runtime、Agent 身份和基线事实登记它。写尝试需要隔离的 `codex/` 分支、专用 worktree 和基线提交。只读尝试需要起始 HEAD 基线，且不得包含可写隔离字段。

只遵循合法迁移：从 `registered` 到 `running`，随后进入证据或失败路径，在接受前进行验证，最后合法关闭或取消。绝不改写旧尝试。重试决定必须为同一 Work Item 登记新的 Execution ID。

原生 sub-agent 返回结构化报告，包括摘要、声明的变更文件、风险、未解决问题和回退说明。它不得编辑 Registry、Controller Decision、Work Item 状态或不相关的 Work Item 文件。所有持久化生命周期变更均由 Controller 通过 CLI 完成。
