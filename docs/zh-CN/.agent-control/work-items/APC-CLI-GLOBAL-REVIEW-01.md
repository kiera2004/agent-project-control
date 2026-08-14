---
schemaVersion: "0.1"
id: APC-CLI-GLOBAL-REVIEW-01
title: 增加有界的只读 Global Review CLI 报告
deliveryStatus: closed
assuranceLevel: integration_tested
workstreamId: experience
locked: false
objective: 增加只读的 agent-control review 命令，从现有 Work Item、Execution、Git 事实和控制面状态推导有限的项目级治理信号，并在不修改项目状态的情况下建议 continue、integrate、reprioritize、freeze_local_fix 或 request_user_decision。
nonGoals:
  - 不归档或删除 Registry 和 Work Item 历史
  - 不自动创建 Work Item、修改路线图优先级或增加质量门
  - 不扫描源码树或调用 LLM Agent
  - 不替代 doctor、takeover 或 Evidence 检查
  - 不实现 Enterprise Runtime 能力
dependencies:
  - APC-TAKEOVER-POLICY-01
  - APC-SKILL-GOVERNANCE-03
contextRefs:
  - src/cli/main.mjs
  - src/cli/takeover-command.mjs
  - src/core/work-items.mjs
  - src/core/executions.mjs
  - src/storage/execution-registry-store.mjs
  - src/storage/work-item-store.mjs
  - tests/integration/takeover.test.mjs
  - tests/integration/cli-routing.test.mjs
allowedPaths:
  - src/cli/**
  - src/core/**
  - src/storage/**
  - tests/unit/**
  - tests/integration/**
  - tests/scenarios/**
forbiddenPaths:
  - .agent-control/**
  - skill/**
  - schemas/**
  - package.json
  - package-lock.json
  - examples/**
acceptanceCriteria:
  - agent-control review 和 review --json 只读且可从 binary 访问
  - Review 报告重试、路径修改、可用的质量门增长输入、implemented 到 integrated 滞留和控制面脏状态等有限信号
  - Review 只输出五种有界建议
  - Review 不扫描源码、不修改 Registry、Work Item、Git 或路线图
  - 空控制面和只有历史数据的控制面不会被描述为完成失败
  - doctor、takeover、生命周期和 Evidence 行为保持兼容
  - 必需测试和 npm run check 通过
requiredTests:
  - npm test -- tests/integration/global-review.test.mjs tests/integration/cli-routing.test.mjs
  - npm run check
rollback:
  strategy: revert_commit
---
