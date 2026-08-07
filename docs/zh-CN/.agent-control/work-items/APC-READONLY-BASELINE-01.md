---
schemaVersion: "0.1"
id: APC-READONLY-BASELINE-01
title: 只读 Execution 基线证据
deliveryStatus: closed
assuranceLevel: integration_tested
workstreamId: domain
locked: false
objective: 为只读 Execution 持久化并验证起始 Git 提交，使执行期间产生的提交无法绕过零变更约束。
nonGoals: ["为只读 Execution 提供分支或 worktree 隔离", "改变 Agent Runtime"]
dependencies: ["APC-EXECUTION-01", "APC-EVIDENCE-01"]
contextRefs: ["schemas/execution.schema.json", "src/core/executions.mjs", "src/core/evidence.mjs"]
allowedPaths: ["schemas/execution.schema.json", "src/core/executions.mjs", "src/cli/execution-command.mjs", "src/core/evidence.mjs", "tests/unit/schema.test.mjs", "tests/unit/executions.test.mjs", "tests/unit/evidence.test.mjs", "tests/integration/executions.test.mjs", "tests/integration/evidence.test.mjs", "tests/integration/doctor.test.mjs"]
forbiddenPaths: [".agent-control/**", "src/git/**", "src/storage/**"]
acceptanceCriteria: ["只读登记持久化起始提交", "执行期间的新提交被报告为变更文件", "工作树变更仍阻止接受", "写 Execution 行为保持兼容"]
requiredTests: ["npm test -- tests/unit/schema.test.mjs tests/unit/executions.test.mjs tests/unit/evidence.test.mjs tests/integration/executions.test.mjs tests/integration/evidence.test.mjs"]
rollback:
  strategy: revert_commit
---

# 只读 Execution 基线证据

使用现有 `baseCommit` 字段作为只读观察基线，同时保持 branch 和 worktree 为 null。应同时更新合同、生命周期、collector、inspector 和兼容性测试。
