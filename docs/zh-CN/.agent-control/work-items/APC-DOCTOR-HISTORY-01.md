---
schemaVersion: "0.1"
id: APC-DOCTOR-HISTORY-01
title: 让 doctor 保留被拒绝的只读机器证据
deliveryStatus: closed
assuranceLevel: integration_tested
workstreamId: core
locked: false
objective: 允许 doctor 将终态只读执行中由机器检测到的修改保留为合法审计历史，同时继续拒绝执行 Agent 声称修改文件。
nonGoals:
  - 削弱 Execution Inspector
  - 删除历史 Evidence
  - 修改只读执行的验收规则
dependencies:
  - APC-PUBLISH-01
contextRefs:
  - src/cli/doctor-command.mjs
  - tests/integration/doctor.test.mjs
  - src/core/evidence.mjs
allowedPaths:
  - src/cli/doctor-command.mjs
  - tests/integration/doctor.test.mjs
forbiddenPaths:
  - .agent-control/**
  - schemas/**
  - package.json
  - package-lock.json
acceptanceCriteria:
  - doctor 接受已拒绝或已关闭的只读 Execution 中保留的机器检测修改
  - doctor 拒绝声称修改文件的只读 executor report
  - Inspector 验收阻断规则保持不变
requiredTests:
  - npm test -- tests/integration/doctor.test.mjs
  - npm run check
rollback:
  strategy: revert_commit
---

# 只读历史证据修复

本文件是英文 Work Item 的简体中文镜像；机器可读的英文原件仍是权威来源。
