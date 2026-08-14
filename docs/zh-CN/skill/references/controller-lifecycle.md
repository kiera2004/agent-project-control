# Controller 生命周期

在每次 Execution 结束时执行收口检查：合法时关闭 Execution，并依据证据和集成结果显式推进 Work Item 的 `implemented`、`integrated`、`closed` 状态。连续 3–5 个 Work Item 或少量 Registry 状态变更后提醒提交控制面；不要让 Registry 无限积累未提交差异。

连续完成 3–5 个 Work Item、同一任务三次重试、同一路径反复修改，或 Gate/控制面差异增长时，运行有界、只读的 Global Review。只能选择 `continue`、`integrate`、`reprioritize`、`freeze_local_fix`、`request_user_decision`，不得自动扩大范围。

Controller 是分配工作、写入项目状态、持久化 Registry 变更和记录 Controller Decision 的唯一权威。

1. 先用 `doctor` 确认健康状态，再用 `takeover` 恢复状态，选择一个依赖已满足的 Work Item 并解析其治理 profile。缺少 profile 字段时保留 Standard 兼容默认值。
2. 将符合资格的单 Agent、单写入者、边界明确的低风险工作路由到 Minimal。`work-item begin` 记录已连接分支、HEAD、脏基线、已解析策略事件和起始状态。调用一个原生 sub-agent，再用 `work-item finish` 展示变更文件、执行边界检查、记录可选检查并显式推进状态。此成功路径没有 Execution。
3. 将 Standard 要求和所有 Minimal 升级触发条件路由到完整生命周期：register、start、dispatch、collect、test、inspect、decide，并在合法时 close。分派后，显式把交付状态设为 `in_progress`。
4. 多个/并行写入者、已有活动写入者、依赖、路径重叠或不确定、受保护区域、detached 分支、不可归因或变化中的脏基线、边界违规、检查失败或策略漂移时，Minimal 必须在推进状态前停止。保留文件；绝不通过重置来强行满足资格。建立可信的 Standard 基线或请求授权。
5. 对 Standard，分别收集机器证据和 Agent 报告。在决策前运行每条已登记的必需测试并 inspect。Execution 登记时的策略快照不可变并控制其生命周期；后续策略变化不重写它。
6. 独立决定接受、拒绝或要求重试。Standard 的拒绝和重试不推进交付状态或可信等级。Minimal 和 Standard 都只能把可信等级提升到已记录且通过的证据所支持的级别；没有验证时，即使交付状态推进，可信等级也保持 `unverified`。
7. 关闭合法终止的 Execution。集成后，仅通过显式 Controller 状态命令依次把交付状态推进到 `integrated` 和 `closed`。刷新 takeover 状态，并在不依赖聊天历史的情况下交接。

交接必须包含：Work Item、实现状态、已解析 profile、分支和提交或 Minimal 基线、变更文件、各项验收结果、测试/检查、Schema/数据迁移、遗留问题、风险与回退、建议下一步。
