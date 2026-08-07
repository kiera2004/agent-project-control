---
schemaVersion: "0.1"
id: APC-SKILL-01
title: Controller Skill
deliveryStatus: closed
assuranceLevel: integration_tested
workstreamId: experience
locked: false
objective: 实现简洁的 Agent Skill、渐进式参考资料、Codex 元数据，以及严格的 Skill/CLI 职责边界。
nonGoals: ["在自然语言中重复实现 CLI 逻辑", "因普通代码问题触发"]
dependencies: ["APC-INIT-01", "APC-TAKEOVER-01", "APC-EVIDENCE-01", "APC-CLI-INTEGRATION-01"]
contextRefs: ["README.md", "schemas/execution.schema.json"]
allowedPaths: ["skill/**", "tests/scenarios/skill*"]
forbiddenPaths: [".agent-control/**", "src/**"]
acceptanceCriteria: ["自然语言驱动生命周期", "Skill 将事实处理委托给 CLI", "缺少 Work Item 时阻止代码变更", "不合格证据阻止晋级", "非治理提示不触发"]
requiredTests: ["npm test -- tests/scenarios/skill.test.mjs"]
rollback:
  strategy: revert_commit
---

# Controller Skill

返回结构化执行报告；不得修改 Registry 或 Controller Decision。
