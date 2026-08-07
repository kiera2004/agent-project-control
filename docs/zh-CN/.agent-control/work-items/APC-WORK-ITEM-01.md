---
schemaVersion: "0.1"
id: APC-WORK-ITEM-01
title: Work Item 合同
deliveryStatus: closed
assuranceLevel: integration_tested
workstreamId: domain
locked: false
objective: 实现 Work Item 的 create、validate、list、show、ready、依赖循环检测和活动写入路径冲突检测。
nonGoals: ["收集 Execution Evidence"]
dependencies: ["APC-SCHEMA-01", "APC-STORAGE-01"]
contextRefs: ["schemas/work-item.schema.json", ".agent-control/work-items/TEMPLATE.md"]
allowedPaths: ["src/core/work-items.mjs", "src/cli/work-item-command.mjs", "tests/unit/work-items*", "tests/integration/work-items*"]
forbiddenPaths: [".agent-control/**", "src/git/**"]
acceptanceCriteria: ["可检测循环依赖", "拒绝重复 ID", "冲突写任务不能同时 ready", "非冲突任务可以并行"]
requiredTests: ["npm test -- tests/unit/work-items.test.mjs tests/integration/work-items.test.mjs"]
rollback:
  strategy: revert_commit
---

# Work Item 合同

返回结构化执行报告；不得修改 Registry 或 Controller Decision。
