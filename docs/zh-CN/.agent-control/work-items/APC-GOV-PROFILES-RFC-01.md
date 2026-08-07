---
schemaVersion: "0.1"
id: APC-GOV-PROFILES-RFC-01
title: 定义自适应治理级别 RFC
deliveryStatus: implemented
assuranceLevel: integration_tested
workstreamId: domain
locked: false
objective: 定义治理级别的不可变安全底线、策略维度、Minimal 与 Standard 预设、Enterprise 设计门槛、解析规则和迁移语义。
nonGoals:
  - 实现治理级别的运行时行为
  - 声称 Enterprise 已可用
  - 添加权限系统或远程服务
dependencies: []
contextRefs:
  - schemas/config.schema.json
  - schemas/work-item.schema.json
  - schemas/execution.schema.json
  - src/core/evidence.mjs
  - skill/SKILL.md
allowedPaths:
  - docs/governance-profiles.md
  - docs/zh-CN/docs/governance-profiles.md
forbiddenPaths:
  - src/**
  - schemas/**
  - package.json
  - package-lock.json
acceptanceCriteria:
  - RFC 将不可变安全底线与可配置流程策略分离
  - Standard 明确与当前行为向后兼容
  - Minimal 具有具体的精简命令流程和 Evidence 合同
  - 明确项目默认值、最低级别和 Work Item 覆盖的解析规则
  - 明确策略快照以及升级和降级规则
  - Enterprise 在获得真实使用反馈前保持设计门禁
  - 英文版和简体中文版实质等价
requiredTests:
  - npm test -- tests/scenarios/localization.test.mjs
  - npm run check
rollback:
  strategy: revert_commit
---
