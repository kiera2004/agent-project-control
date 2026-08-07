# Execution 合同

一个 Execution 是针对一个 Work Item 的一次不可变 Standard 尝试。Minimal begin/finish 不创建 Execution；如果 Minimal 不再符合资格，先停止，只有在建立可信基线后才登记新的 Standard 尝试。

Standard 必须在工作开始前登记模式、runtime、Agent 身份、基线事实和已解析的不可变策略快照。写尝试需要隔离的 `codex/` 分支、专用 worktree 和基线提交。只读尝试需要起始 HEAD 基线，且不得包含可写隔离字段。旧版 `0.1` Execution 按 Standard 解释且不被重写。

只遵循合法转换：从 `registered` 到 `running`，随后进入证据或失败路径，在接受前验证，最后合法关闭或取消。collect、test、inspect、decide、close、doctor 和 takeover 使用捕获的策略快照，而不是按 profile 名称重新构造当前策略。项目最低策略提高会报告为漂移，验收需要新的合规 Execution；最低策略降低不会削弱已有尝试。

绝不改写旧尝试。重试决策必须为同一 Work Item 登记新的 Execution ID；该重试会在自身登记时获得新解析的快照。原生 sub-agent 返回包含摘要、声明变更文件、风险、未解决问题和回退说明的结构化报告。它不得编辑 Registry、Controller Decision、Work Item 状态或无关 Work Item 文件。所有持久化生命周期变更均由 Controller 通过 CLI 完成。
