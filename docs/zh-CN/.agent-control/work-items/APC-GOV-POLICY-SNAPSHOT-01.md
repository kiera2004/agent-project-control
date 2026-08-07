---
schemaVersion: "0.1"
id: APC-GOV-POLICY-SNAPSHOT-01
title: 持久化 Execution 策略快照并执行策略漂移规则
deliveryStatus: implemented
assuranceLevel: integration_tested
workstreamId: domain
locked: false
objective: 为每个新 Standard Execution 解析并持久化不可变策略快照，在整个生命周期中使用它，重试时创建新快照，并在项目最低级别变化时展示或阻止活动策略漂移。
nonGoals:
  - 改写旧 0.1 Execution 历史
  - 添加 Enterprise 策略
  - 添加远程审计或分布式锁
  - 改变 Minimal 无 Execution 事件存储
dependencies:
  - APC-GOV-MINIMAL-CLI-01
contextRefs:
  - docs/governance-profiles.md
  - schemas/execution.schema.json
  - src/core/governance-policy.mjs
  - src/core/executions.mjs
  - src/cli/execution-command.mjs
  - src/cli/doctor-command.mjs
  - src/cli/takeover-command.mjs
allowedPaths:
  - schemas/execution.schema.json
  - src/core/policy-snapshot.mjs
  - src/core/executions.mjs
  - src/core/evidence.mjs
  - src/cli/execution-command.mjs
  - src/cli/doctor-command.mjs
  - src/cli/takeover-command.mjs
  - tests/unit/policy-snapshot.test.mjs
  - tests/unit/executions.test.mjs
  - tests/unit/evidence.test.mjs
  - tests/unit/schema.test.mjs
  - tests/integration/executions.test.mjs
  - tests/integration/doctor.test.mjs
  - tests/integration/takeover.test.mjs
  - tests/integration/takeover-test-helper.mjs
forbiddenPaths:
  - schemas/config.schema.json
  - schemas/work-item.schema.json
  - src/storage/**
  - templates/**
  - package.json
  - package-lock.json
acceptanceCriteria:
  - 旧 0.1 Execution 保持有效并解释为 standard profile 0.1.1，且不改写
  - 新 CLI 注册创建 Schema 0.2 Execution，快照包含 resolver、policy、安全底线、维度、解析输入、时间以及 Config 和 Work Item 的规范 SHA-256 修订值
  - 显式注册 Execution 会将 Minimal 选择增强为 Standard 并记录升级原因
  - collect、test、inspect、decide 和 close 从 Execution 快照而非当前默认值或调用方覆盖推导策略
  - Retry 创建新 Execution ID 和基于当前 Config/Work Item 的新快照，同时保留旧快照
  - 项目最低级别升到活动快照之上时，doctor 和 takeover 报告，并阻止接受，直到存在合规的新 Execution
  - 降低默认值或最低级别绝不削弱活动快照
  - 生命周期转换期间快照字段不可修改
requiredTests:
  - npm test -- tests/unit/policy-snapshot.test.mjs tests/unit/executions.test.mjs tests/unit/evidence.test.mjs tests/unit/schema.test.mjs
  - npm test -- tests/integration/executions.test.mjs tests/integration/doctor.test.mjs tests/integration/takeover.test.mjs
  - npm run check
rollback:
  strategy: revert_commit
---
