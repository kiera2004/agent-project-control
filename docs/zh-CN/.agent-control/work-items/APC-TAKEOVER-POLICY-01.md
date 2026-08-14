---
schemaVersion: "0.1"
id: APC-TAKEOVER-POLICY-01
title: 让 takeover 安全消费捕获的 Execution 策略
deliveryStatus: closed
assuranceLevel: integration_tested
workstreamId: experience
locked: false
objective: 修复 Controller takeover，使历史和当前 Execution 的 Evidence 检查直接消费捕获的 resolved policy，而不会经过 profile 请求解析器，同时保持策略漂移和能力安全约束。
nonGoals:
  - 不增加 Global Review 或归档命令
  - 不改变治理级别语义
  - 不修改外部消费者仓库
  - 不削弱 Evidence 阻断规则或允许调用方覆盖策略
dependencies:
  - APC-SKILL-GOVERNANCE-03
contextRefs:
  - src/core/evidence.mjs
  - src/core/policy-snapshot.mjs
  - src/cli/takeover-command.mjs
  - tests/integration/takeover.test.mjs
  - tests/unit/evidence.test.mjs
allowedPaths:
  - src/core/evidence.mjs
  - src/core/policy-snapshot.mjs
  - src/cli/takeover-command.mjs
  - tests/integration/takeover.test.mjs
  - tests/unit/evidence.test.mjs
forbiddenPaths:
  - .agent-control/**
  - skill/**
  - schemas/**
  - package.json
  - package-lock.json
acceptanceCriteria:
  - takeover --json 在当前仓库成功运行
  - takeover 能消费捕获的策略对象，不再出现 capability override 错误
  - 当前最低治理级别提高时仍能报告 policy drift
  - 调用方提供的 capability override 仍被拒绝
  - 现有 Evidence 验收阻断规则不变
  - 必需测试和 npm run check 通过
requiredTests:
  - npm test -- tests/integration/takeover.test.mjs tests/unit/evidence.test.mjs
  - npm run check
rollback:
  strategy: revert_commit
---
