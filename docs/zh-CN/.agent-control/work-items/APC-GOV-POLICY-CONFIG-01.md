---
schemaVersion: "0.1"
id: APC-GOV-POLICY-CONFIG-01
title: 添加治理默认值、最低级别和 Work Item 覆盖
deliveryStatus: implemented
assuranceLevel: integration_tested
workstreamId: domain
locked: false
objective: 引入向后兼容的 0.2 配置和 Work Item Schema，用于项目治理默认值、最低级别和逐 Work Item 覆盖，并集中解析和钳制，不改写 0.1 项目。
nonGoals:
  - 持久化 Execution 策略快照
  - 添加 Minimal begin 或 finish CLI 命令
  - 自动改写现有项目文件
  - 支持 Enterprise
dependencies:
  - APC-GOV-MINIMAL-CORE-01
contextRefs:
  - docs/governance-profiles.md
  - schemas/config.schema.json
  - schemas/work-item.schema.json
  - src/core/config.mjs
  - src/core/governance-policy.mjs
  - templates/control-plane/config.yaml
  - templates/control-plane/work-items/TEMPLATE.md
allowedPaths:
  - schemas/config.schema.json
  - schemas/work-item.schema.json
  - src/core/config.mjs
  - src/core/governance-policy.mjs
  - templates/control-plane/config.yaml
  - templates/control-plane/work-items/TEMPLATE.md
  - docs/zh-CN/templates/control-plane/config.yaml
  - docs/zh-CN/templates/control-plane/work-items/TEMPLATE.md
  - tests/unit/schema.test.mjs
  - tests/unit/governance-policy.test.mjs
  - tests/unit/config.test.mjs
  - tests/integration/init.test.mjs
  - tests/scenarios/release.test.mjs
forbiddenPaths:
  - schemas/execution.schema.json
  - schemas/evidence.schema.json
  - src/cli/**
  - src/storage/**
  - package.json
  - package-lock.json
acceptanceCriteria:
  - 现有 0.1 Config 和 Work Item 文档保持有效，字段缺失时解析为 Standard
  - 0.2 Config 只接受 Minimal 或 Standard 的 default 和 minimum，并拒绝 Enterprise 或未知值
  - 0.2 Work Item 可请求 Minimal 或 Standard，而 0.1 文档拒绝新 profile 字段
  - Work Item 覆盖受项目最低级别钳制，并支持增强到 Standard
  - 解析元数据记录请求的默认值、最低级别、覆盖和最终 profile，且不修改输入
  - 新 init 模板使用 0.2 Schema，同时默认保持 Standard 行为
  - 英文和中文 Work Item 模板保持等价
requiredTests:
  - npm test -- tests/unit/schema.test.mjs tests/unit/governance-policy.test.mjs tests/unit/config.test.mjs
  - npm test -- tests/integration/init.test.mjs
  - npm run check
rollback:
  strategy: revert_commit
---
