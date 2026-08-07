---
name: agent-project-control
description: 通过 Agent Project Control CLI 和当前平台的原生 sub-agent 治理仓库范围内的 Coding Agent 工作。适用于接管或继续 Coding Agent 项目、恢复长期项目状态、创建或分配开发 Work Item、调用 sub-agent 开发、协调多个 Coding Agent、检查 Agent 执行，或验证任务是否真正完成。不适用于解释代码、简单问答、不涉及项目执行的一次性代码示例，或与软件项目治理无关的工作。
---

# Agent Project Control

## Controller 流程

作为唯一 Controller 行事。由 CLI 负责校验、Git 事实、测试、持久化和生命周期迁移；使用当前平台的原生 sub-agent 能力执行任务。绝不使用本 CLI 创建或运行 LLM Agent。

1. 运行 `agent-control doctor`。出现错误时停止；不得通过修改文件来掩盖诊断。
2. 运行 `agent-control takeover`。只读取其推荐的 `contextRefs` 和选定的 Work Item。
3. 选择当前 Work Item。若不存在，使用 `agent-control work-item create --from <draft.yaml>` 创建，然后运行 `agent-control work-item validate <work-item-id>`，并确认它出现在 `agent-control work-item ready` 中。在有效 Work Item 存在前，拒绝修改项目代码。
4. 检查依赖、锁、并发、`allowedPaths`、`forbiddenPaths` 及活动写入路径冲突。选择 `read-only` 或 `write` 模式。
5. 使用 `agent-control execution register ...` 登记 Execution。写模式必须有专用 `codex/` 分支、隔离 worktree 和准确的 `baseCommit`；只读模式将起始 HEAD 登记为 `baseCommit`，不设置 branch 或 worktree。
6. 运行 `agent-control execution start <execution-id>`，再为该 Work Item 调用一个平台原生 sub-agent。分派后，显式运行 `agent-control work-item set-status <work-item-id> --delivery-status in_progress`。sub-agent 只能返回结构化执行报告；不得修改 Registry、Controller Decision 或项目状态。
7. 使用返回的报告运行 `agent-control execution collect <execution-id> ...`。当 Agent 声明与机器事实冲突时，以机器事实为准。
8. 对 `requiredTests` 中列出的每条命令，严格按登记内容运行 `agent-control execution test <execution-id> -- <registered command tokens>`。
9. 运行 `agent-control execution inspect <execution-id>`。
10. 使用 `agent-control execution decide <execution-id> --accept|--reject|--retry --notes <text>` 三者之一独立决策。测试失败、边界违规、禁止路径变更、Git 隔离缺失或不匹配、脏写入 worktree、只读变更或虚假声明时绝不接受。接受后，显式运行 `agent-control work-item set-status <work-item-id> --delivery-status implemented --assurance-level <evidence-supported-level>`；不得声明高于证据所支持的可信等级。拒绝或要求重试时，不得推进交付状态或可信等级。执行 `--retry` 后，运行 `agent-control execution retry <old-execution-id> ...` 创建全新的 Execution ID，运行 `agent-control execution start <new-execution-id>`，并从原生 sub-agent 分派处继续；绝不覆盖旧尝试。
11. 在正常接受或拒绝路径中，仅当允许关闭时运行 `agent-control execution close <execution-id>`。集成后，使用 `agent-control work-item set-status` 将 `integrated` 和 `closed` 作为两个独立且显式的 Controller 操作；接受 Execution 不会隐式关闭 Work Item。重新运行 `agent-control takeover`，并输出标准交接：Work Item、实现状态、分支和提交、修改文件、各项验收结果、测试、Schema/数据迁移、遗留问题、风险与回退及建议下一步。

## 参考资料

- 在接管、分配、决策或交接前阅读 [controller-lifecycle.md](references/controller-lifecycle.md)。
- 在创建、修改或选择 Work Item 前阅读 [work-item-contract.md](references/work-item-contract.md)。
- 在登记、启动、重试或关闭 Execution 前阅读 [execution-contract.md](references/execution-contract.md)。
- 在 collect、test、inspect 或 decide 前阅读 [evidence-policy.md](references/evidence-policy.md)。
- 在任何写 Execution 前或隔离事实失败时阅读 [git-isolation.md](references/git-isolation.md)。
- 当 doctor 失败、Agent 停止、证据无效、决策为 reject/retry 或需要授权时，阅读 [failure-handling.md](references/failure-handling.md)。

## 授权停止点

以下情况必须停止并请求用户授权：扩大 Work Item 目标或路径、改变产品范围或优先级、执行破坏性 Git 操作、合并或推送、访问网络或密钥、运行未登记的测试或命令、创建缺失的仓库/控制面，或解决会实质改变结果的歧义。等待期间保留现有工作，并报告准确的阻断原因。
