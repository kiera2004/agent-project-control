---
name: agent-project-control
description: 通过 Agent Project Control CLI 和当前平台的原生 sub-agent 治理仓库范围内的 Coding Agent 工作。适用于接管或继续 Coding Agent 项目、恢复长期项目状态、创建或分配开发 Work Item、调用 sub-agent 开发、协调多个 Coding Agent、检查 Agent 执行，或验证任务是否真正完成。不适用于解释代码、简单问答、不涉及项目执行的一次性代码示例，或与软件项目治理无关的工作。
---

# Agent Project Control

## 批次节奏与收口

治理级别必须作为有边界的工作模式使用：`minimal` 仅适用于单 Agent、低风险、边界清晰的任务；`standard` 是兼容默认值；`enterprise` 当前不支持，必须明确停止。级别可以减少流程负担，但不能降低安全底线或凭空提高可信等级。

在连续完成 3–5 个 Work Item、同一任务重试三次、同一路径区域反复修改，或发现 Gate、未提交控制面差异、`implemented` 堆积时，执行一次有界且只读的 Global Review。只能输出 `continue`、`integrate`、`reprioritize`、`freeze_local_fix` 或 `request_user_decision`，不得静默改写路线图或无限新增 Gate。

同一任务三次重试、同一路径四次近期执行，或新增 Gate 没有降低已度量风险时，触发局部修复熔断器：先停止新的写 Execution，保留证据并完成 Global Review。每次接受或拒绝后都要完成 Execution/Work Item 收口，并提醒 Controller 在有限批次后提交控制面变更，避免 Registry 长期保持巨量未提交差异。

## Controller 流程

作为唯一 Controller 行事。由 CLI 负责校验、Git 事实、测试、持久化和生命周期转换；使用当前平台的原生 sub-agent 能力执行任务。绝不使用本 CLI 创建或运行 LLM Agent。

1. 运行 `agent-control doctor`。出现错误时停止；不得修改文件来掩盖诊断。
2. 运行 `agent-control takeover`。只读取其推荐的 `contextRefs` 和选定的 Work Item。
3. 选择依赖已满足且未锁定的 Work Item。若不存在，使用 `agent-control work-item create --from <draft.yaml>` 创建，运行 `agent-control work-item validate <work-item-id>`，并确认它出现在 `agent-control work-item ready` 中。在有效 Work Item 存在前，拒绝修改项目代码。
4. 从已校验的项目配置和 Work Item 解析治理策略。缺少 profile 字段时使用 `standard`。应用项目最低策略和安全底线，然后持续评估 Agent/写入者数量、活动写入者、依赖、路径冲突、受保护区域、基线可归因性和所需证据。Enterprise（`enterprise`）不受支持，必须明确失败。
5. 只选择一条路径：
   - **Minimal：**仅适用于一个 Agent、一个写入者、边界明确的低风险路径、无协调依赖且当前分支已连接、基线可归因的工作。运行 `agent-control work-item begin <work-item-id>`，调用一个原生 sub-agent，再运行 `agent-control work-item finish <work-item-id>`。成功的 Minimal 流程不创建 Execution。它记录基线与变更文件事实、保留边界失败，并且只把可信等级推进到已记录检查所支持的级别；没有验证时保持 `unverified`。
   - **Standard：**使用下面的完整 Execution 生命周期。项目最低策略或 Work Item 选择 Standard，或者存在任何升级触发条件时，都必须使用 Standard。
6. 对 Standard，检查依赖、锁、并发、`allowedPaths`、`forbiddenPaths` 和活动写任务路径冲突。使用 `agent-control execution register ...` 登记；写模式需要专用 `codex/` 分支、隔离 worktree 和准确的 `baseCommit`，只读模式则记录起始 HEAD 且不含可写隔离字段。登记时持久化不可变策略快照。运行 `agent-control execution start <execution-id>`，调用一个平台原生 sub-agent，并在分派后运行 `agent-control work-item set-status <work-item-id> --delivery-status in_progress`。sub-agent 不得修改 Registry、Controller Decision 或项目状态。
7. 使用结构化执行报告运行 `agent-control execution collect <execution-id> ...`。以机器事实为准。对每条 `requiredTests` 命令，严格按登记内容运行 `agent-control execution test <execution-id> -- <registered command tokens>`，再运行 `agent-control execution inspect <execution-id>`。
8. 独立使用且只使用一条 `agent-control execution decide <execution-id> --accept|--reject|--retry --notes <text>`。测试失败、测试缺失、边界违规、禁止路径变更、无效提交、基线/worktree 不匹配、脏写 worktree、只读变更、虚假声明或活动策略漂移时绝不接受。接受后，显式运行 `agent-control work-item set-status <work-item-id> --delivery-status implemented --assurance-level <evidence-supported-level>`。拒绝或要求重试的决策不得推进交付状态或可信等级。执行 `--retry` 后，运行 `agent-control execution retry <old-execution-id> ...`，再运行 `agent-control execution start <new-execution-id>`；绝不覆盖旧尝试或其快照。
9. 在正常接受或拒绝路径上，仅当合法时运行 `agent-control execution close <execution-id>`。集成后，只能通过显式 Controller 状态命令依次把 Work Item 推进到 `integrated` 和 `closed`。接受 Execution 绝不会隐式关闭 Work Item。重新运行 `agent-control takeover` 并输出标准交接。

## 自动升级与停止

开始工作前，以下情况必须路由到 Standard：多个 Agent 或写入者、已有活动写入者、计划并行写入、依赖、路径重叠或归属不确定、受保护/高风险区域、要求测试/证据/决策/隔离，或项目最低策略/Work Item 覆盖要求 Standard。Minimal 工作期间，如果分支变为 detached、脏基线不可归因或意外变化、路径越出合同、测试失败、出现协调需要或策略要求漂移，必须在推进状态前停止。保留文件和历史；建立可信的 Standard 基线或请求授权。绝不通过重置用户工作来制造资格。

活动 Standard Execution 始终使用其登记时的不可变快照。最低策略提高属于漂移：doctor/takeover 发出警告，验收需要新的合规 Execution。最低策略降低不会削弱现有 Execution。旧版 `0.1` 项目和 Execution 保持 Standard 兼容且不重写历史。

## 参考资料

- 在接管、策略路由、分配、决策或交接前阅读 [controller-lifecycle.md](references/controller-lifecycle.md)。
- 在创建、修改或选择 Work Item 前阅读 [work-item-contract.md](references/work-item-contract.md)。
- 在任何 Standard 登记、启动、重试或关闭前阅读 [execution-contract.md](references/execution-contract.md)。
- 在 Minimal finish 或 Standard collect、test、inspect、decide 前阅读 [evidence-policy.md](references/evidence-policy.md)。
- 在 Standard 写工作前，或分支、基线、隔离事实失败时阅读 [git-isolation.md](references/git-isolation.md)。
- 当 doctor 失败、Minimal 必须停止/升级、Agent 停止、证据无效、决策为 reject/retry 或需要授权时，阅读 [failure-handling.md](references/failure-handling.md)。

## 授权停止点

以下情况必须停止并请求用户授权：扩大 Work Item 目标或路径、改变产品范围或优先级、执行破坏性 Git 操作、合并或推送、访问网络或密钥、运行未登记的测试或命令、创建缺失的仓库/控制面，或解决会实质改变结果的歧义。等待期间保留现有工作，并报告准确的阻断原因。
