---
schemaVersion: "0.1"
id: APC-SKILL-GOVERNANCE-03
title: 为 Controller Skill 增加自适应治理节奏与全局复盘
deliveryStatus: closed
assuranceLevel: integration_tested
workstreamId: experience
locked: false
objective: 为 Agent Project Control Skill 及其双语参考文档增加有界的 Global Review，使长期项目能够定期复盘、停止重复局部重试、明确选择 Minimal/Standard/Enterprise 治理级别，并完成 Execution 与控制面收口，而不会把 Enterprise 流程强加给小型项目。
nonGoals:
  - 不修改外部 FlowSocial 或任何消费者仓库
  - 不实现新的 Coding Agent Runtime 或通信层
  - 不增加自动路线图重排、破坏性清理或自动合并
  - 未经评估不宣称 Enterprise Runtime 已实现
dependencies:
  - APC-GOV-DOCS-SKILL-01
contextRefs:
  - skill/SKILL.md
  - skill/references/controller-lifecycle.md
  - skill/references/failure-handling.md
  - skill/references/evidence-policy.md
  - docs/governance-profiles.md
  - README.md
allowedPaths:
  - skill/SKILL.md
  - skill/references/**
  - docs/governance-profiles.md
  - docs/zh-CN/**
  - README.md
  - tests/scenarios/skill.test.mjs
  - tests/scenarios/localization.test.mjs
forbiddenPaths:
  - src/**
  - schemas/**
  - package.json
  - package-lock.json
  - .agent-control/**
  - examples/**
acceptanceCriteria:
  - Skill 明确定义 Minimal、Standard 和 Enterprise 行为，且不夸大尚未支持的 Enterprise 实现
  - Skill 定义有界的 Global Review 触发条件和决策
  - Skill 定义重试/局部修复熔断，并要求 Controller 停止进行复盘
  - Skill 定义 Execution、Work Item 收口以及控制面提交提醒
  - Skill 将事实和生命周期强制交给 CLI，不在文档中重复实现 Git 或 Schema 逻辑
  - 小型 Demo 和非治理问题不会触发完整治理流程
  - 英文 Markdown 变更有同步的中文镜像
  - 场景测试和本地化测试验证新行为，现有检查全部通过
requiredTests:
  - npm test -- tests/scenarios/skill.test.mjs tests/scenarios/localization.test.mjs
  - npm run check
rollback:
  strategy: revert_commit
---
