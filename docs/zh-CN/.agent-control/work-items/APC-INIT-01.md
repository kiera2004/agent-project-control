---
schemaVersion: "0.1"
id: APC-INIT-01
title: 初始化与 doctor
deliveryStatus: closed
assuranceLevel: integration_tested
workstreamId: experience
locked: false
objective: 实现安全 init、dry-run、模板安装，以及提供具体文件诊断的只读 doctor。
nonGoals: ["修改 Work Item", "Execution 生命周期"]
dependencies: ["APC-SCHEMA-01", "APC-STORAGE-01", "APC-GIT-01"]
contextRefs: ["templates/control-plane/config.yaml", "schemas/config.schema.json"]
allowedPaths: ["src/cli/init-command.mjs", "src/cli/doctor-command.mjs", "templates/AGENTS.fragment.md", "templates/control-plane/**", "tests/integration/init*", "tests/integration/doctor*"]
forbiddenPaths: [".agent-control/**"]
acceptanceCriteria: ["新仓库可以初始化", "保留现有控制面", "不清理脏工作区", "Doctor 只读", "Schema 错误指明文件"]
requiredTests: ["npm test -- tests/integration/init.test.mjs tests/integration/doctor.test.mjs"]
rollback:
  strategy: revert_commit
---

# 初始化与 doctor

返回结构化执行报告；不得修改 Registry 或 Controller Decision。
