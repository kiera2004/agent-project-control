---
schemaVersion: "0.1"
id: APC-EVIDENCE-01
title: Evidence 验证
deliveryStatus: closed
assuranceLevel: integration_tested
workstreamId: domain
locked: false
objective: 收集 Git 机器事实，仅执行已登记的 requiredTests，强制路径边界并阻止不安全的接受。
nonGoals: ["信任执行者声明", "任意 Shell 执行"]
dependencies: ["APC-EXECUTION-01", "APC-GIT-01"]
contextRefs: [".agent-control/quality-gates.yaml", "schemas/evidence.schema.json"]
allowedPaths: ["src/core/evidence.mjs", "src/core/boundary.mjs", "tests/unit/evidence*", "tests/integration/evidence*"]
forbiddenPaths: [".agent-control/**"]
acceptanceCriteria: ["检测虚假提交", "Git 事实优先于声明文件", "边界违规阻止接受", "测试失败阻止接受", "脏写入 worktree 阻止接受"]
requiredTests: ["npm test -- tests/unit/evidence.test.mjs tests/integration/evidence.test.mjs"]
rollback:
  strategy: revert_commit
---

# Evidence 验证

返回结构化执行报告；不得修改 Registry 或 Controller Decision。
