---
schemaVersion: "0.1"
id: APC-GOV-STANDARD-01
title: 实现向后兼容的 Standard 策略内核
deliveryStatus: implemented
assuranceLevel: integration_tested
workstreamId: domain
locked: false
objective: 将当前 v0.1.1 治理行为集中定义为不可变的 Standard 策略，并让核心生命周期模块使用解析后的能力，同时不改变现有 CLI、Schema、持久化或行为。
nonGoals:
  - 启用 Minimal 配置或命令
  - 为持久化 Execution 添加策略快照
  - 设计或声称支持 Enterprise
dependencies:
  - APC-GOV-PROFILES-RFC-01
contextRefs:
  - docs/governance-profiles.md
  - src/core/executions.mjs
  - src/core/evidence.mjs
  - src/core/work-items.mjs
  - tests/unit/executions.test.mjs
  - tests/unit/evidence.test.mjs
allowedPaths:
  - src/core/governance-policy.mjs
  - src/core/executions.mjs
  - src/core/evidence.mjs
  - tests/unit/governance-policy.test.mjs
  - tests/unit/executions.test.mjs
  - tests/unit/evidence.test.mjs
forbiddenPaths:
  - schemas/**
  - src/cli/**
  - src/storage/**
  - templates/**
  - package.json
  - package-lock.json
acceptanceCriteria:
  - 对于没有 profile 设置的项目，统一 resolver 返回深度不可变的 Standard 策略
  - 策略描述 RFC 的全部维度和 v0.1.1 Standard 安全要求
  - 在实现前，未知 profile（包括 Minimal 和 Enterprise）会明确失败
  - Execution 注册和 Evidence 检查使用策略能力而非 profile 名称分支
  - 现有 v0.1.1 Execution 和 Evidence 行为保持不变
  - 公共 API 不允许调用者削弱 Standard 安全要求
requiredTests:
  - npm test -- tests/unit/governance-policy.test.mjs
  - npm test -- tests/unit/executions.test.mjs tests/unit/evidence.test.mjs
  - npm run check
rollback:
  strategy: revert_commit
---
