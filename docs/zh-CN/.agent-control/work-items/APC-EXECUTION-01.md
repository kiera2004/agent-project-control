---
schemaVersion: "0.1"
id: APC-EXECUTION-01
title: Execution 生命周期
deliveryStatus: closed
assuranceLevel: integration_tested
workstreamId: domain
locked: false
objective: 实现 register、start、collect、inspect、decide、close 和 retry，同时保留执行历史并确保只有 Controller 可以决策。
nonGoals: ["运行 Coding Agent", "自动合并"]
dependencies: ["APC-SCHEMA-01", "APC-STORAGE-01", "APC-GIT-01", "APC-WORK-ITEM-01"]
contextRefs: ["schemas/execution.schema.json", "schemas/evidence.schema.json"]
allowedPaths: ["src/core/executions.mjs", "src/cli/execution-command.mjs", "tests/unit/executions*", "tests/integration/executions*"]
forbiddenPaths: [".agent-control/**"]
acceptanceCriteria: ["一个 Work Item 支持多个 Execution", "历史不可变", "写执行需要隔离", "只读执行零变更", "只有 Controller 可以决策"]
requiredTests: ["npm test -- tests/unit/executions.test.mjs tests/integration/executions.test.mjs"]
rollback:
  strategy: revert_commit
---

# Execution 生命周期

返回结构化执行报告；不得修改 Registry 或 Controller Decision。
