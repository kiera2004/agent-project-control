---
schemaVersion: "0.1"
id: APC-FINAL-CONTROL-PLANE-01
title: 最终控制面接管收口
deliveryStatus: closed
assuranceLevel: integration_tested
workstreamId: governance
locked: false
objective: 确保已完成的仓库通过 doctor 且没有 APC 安装警告，并确保 takeover 不会为终态 Work Item 推荐操作。
nonGoals:
  - 改写历史 Execution Evidence
  - 改变活动 Work Item 或活动 Execution 的分类
dependencies:
  - APC-RELEASE-01
contextRefs:
  - AGENTS.md
  - templates/AGENTS.fragment.md
  - src/cli/takeover-command.mjs
  - tests/integration/takeover.test.mjs
allowedPaths:
  - AGENTS.md
  - src/cli/takeover-command.mjs
  - tests/integration/takeover.test.mjs
  - tests/integration/doctor.test.mjs
forbiddenPaths:
  - .agent-control/execution-registry.json
  - .agent-control/work-items/**
acceptanceCriteria:
  - Doctor 识别本仓库中的 APC 规则
  - Takeover 从未完成验收中排除属于 closed 或 cancelled Work Item 的历史记录
  - 活动和非终态 Work Item 行为保持不变
  - 历史 Evidence 保持不可变
requiredTests:
  - npm test -- tests/integration/doctor.test.mjs tests/integration/takeover.test.mjs
  - npm test
rollback:
  strategy: revert_commit
---
