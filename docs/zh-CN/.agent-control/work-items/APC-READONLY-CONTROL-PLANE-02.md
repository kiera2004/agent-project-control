---
schemaVersion: "0.1"
id: APC-READONLY-CONTROL-PLANE-02
title: 将 Controller 变更与只读 Agent Evidence 分离
deliveryStatus: closed
assuranceLevel: integration_tested
workstreamId: runtime
locked: false
objective: 防止预期的 Controller Registry 和绑定 Work Item 持久化污染只读 Agent 的变更文件证据，同时保留 Git 基线与边界检测。
nonGoals:
  - 忽略整个控制目录
  - 隐藏已提交的 HEAD 变更
  - 弱化写 Execution Evidence
dependencies:
  - APC-EVIDENCE-01
  - APC-STATUS-HANDOFF-01
contextRefs:
  - src/core/evidence.mjs
  - src/cli/execution-command.mjs
  - src/storage/control-paths.mjs
  - tests/scenarios/controlled-validation.test.mjs
allowedPaths:
  - src/core/evidence.mjs
  - src/cli/execution-command.mjs
  - src/storage/control-paths.mjs
  - skill/references/evidence-policy.md
  - tests/integration/evidence*
  - tests/integration/execution-test-command*
  - tests/unit/evidence*
forbiddenPaths:
  - .agent-control/**
  - schemas/**
  - examples/**
acceptanceCriteria:
  - 默认初始化的只读 Execution 在 Controller 登记和状态持久化后可以收集干净证据
  - 仅从 Agent 变更文件中排除 Registry 产物和绑定 Work Item 的持久化
  - 其他控制面变更仍然可见并构成边界违规
  - 只读基线后的任何 HEAD 变更仍被阻止
  - 写 Evidence 行为保持不变
requiredTests:
  - npm test -- tests/integration/evidence.test.mjs
  - npm test -- tests/integration/execution-test-command.test.mjs
rollback:
  strategy: revert_commit
---

# 只读 Controller 变更分离

使用 CLI 显式提供的仓库相对 Controller 所有路径。绝不忽略整个控制目录。
