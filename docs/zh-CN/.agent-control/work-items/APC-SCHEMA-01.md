---
schemaVersion: "0.1"
id: APC-SCHEMA-01
title: 通用领域 Schema 与生命周期
deliveryStatus: closed
assuranceLevel: unit_tested
workstreamId: domain
locked: false
objective: 为 Config、Work Item、Execution、Evidence、Controller Decision、路径和合法生命周期迁移实现 JSON Schema 与校验。
nonGoals: ["持久化", "Git 检查", "CLI 工作流"]
dependencies: ["APC-FOUNDATION-01"]
contextRefs: [".agent-control/work-items/TEMPLATE.md", ".agent-control/quality-gates.yaml"]
allowedPaths: ["schemas/**", "src/schema/**", "src/core/constants.mjs", "src/core/lifecycle.mjs", "tests/unit/schema*", "tests/unit/lifecycle*"]
forbiddenPaths: [".agent-control/**", "src/git/**", "src/storage/**"]
acceptanceCriteria: ["合法 Fixture 通过", "非法状态失败", "缺失字段失败", "非法路径失败", "执行者不能写 Controller Decision"]
requiredTests: ["npm test -- tests/unit/schema.test.mjs tests/unit/lifecycle.test.mjs"]
rollback:
  strategy: revert_commit
---

# 通用领域 Schema 与生命周期

返回结构化执行报告；不得修改 Registry 或 Controller Decision。
