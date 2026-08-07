---
schemaVersion: "0.1"
id: APC-STATUS-HANDOFF-01
title: Work Item 状态与交接集成
deliveryStatus: closed
assuranceLevel: integration_tested
workstreamId: experience
locked: false
objective: 为合法的 Work Item 交付状态和可信等级更新添加显式 Controller CLI 命令，并使 Skill 交接流程与之对齐。
nonGoals:
  - 自动产品集成
  - 允许 sub-agent 更新项目状态
  - 添加任务管理功能
dependencies:
  - APC-CLI-INTEGRATION-01
  - APC-SKILL-01
contextRefs:
  - src/cli/work-item-command.mjs
  - src/core/work-items.mjs
  - skill/SKILL.md
allowedPaths:
  - src/cli/work-item-command.mjs
  - src/cli/main.mjs
  - src/core/work-items.mjs
  - skill/SKILL.md
  - skill/references/controller-lifecycle.md
  - skill/references/work-item-contract.md
  - tests/integration/work-item*
  - tests/unit/work-items*
  - tests/scenarios/skill*
forbiddenPaths:
  - .agent-control/**
  - schemas/**
  - examples/**
acceptanceCriteria:
  - Controller 可以通过 CLI 独立设置交付状态和可信等级
  - 拒绝非法交付迁移和可信等级降级
  - closed 和 cancelled Work Item 为终态
  - 接受 Execution 不会静默关闭 Work Item
  - Skill 在分派后更新 in_progress，仅在证据被接受后更新 implemented 或更高状态
  - 重试和拒绝绝不将 Work Item 标记为完成
requiredTests:
  - npm test -- tests/integration/work-item-status.test.mjs
  - npm test -- tests/scenarios/skill.test.mjs
rollback:
  strategy: revert_commit
---

# 状态与交接修复

保持交付状态与可信等级相互独立。使用现有原子 Work Item Store，不添加通用任务管理器。
