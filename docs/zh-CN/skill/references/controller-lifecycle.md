# Controller 生命周期

Controller 是分配工作、写入项目状态、持久化 Registry 变更和记录 Controller Decision 的唯一权威。

1. 先用 `doctor` 确认健康状态，再用 `takeover` 恢复状态。
2. 每次执行只选择一个依赖已满足的 Work Item。仅在配置的并发上限内并行处理范围不重叠的就绪任务。
3. 调用平台原生 sub-agent 前先登记并启动 Execution。分派后，将 Work Item 交付状态显式设为 `in_progress`。
4. 分别收集机器证据和 Agent 报告。运行所有已登记的必需测试，并在决策前执行 inspect。
5. 独立作出接受、拒绝或要求重试的决定。只有已接受的证据才能显式将交付状态推进至 `implemented`，并将可信等级提升到证据支持的级别。拒绝和重试均不推进这两个字段。
6. 关闭允许终止的 Execution。仅在集成后，通过显式 Controller 状态命令依次将 Work Item 交付状态推进至 `integrated` 和 `closed`；接受 Execution 绝不会自动关闭它。刷新 takeover 状态，并在不依赖聊天记录的情况下交接。

交接必须包含：Work Item、实现状态、分支和提交、修改文件、各项验收结果、测试、Schema/数据迁移、遗留问题、风险与回退及建议下一步。
