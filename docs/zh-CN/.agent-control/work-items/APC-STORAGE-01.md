---
schemaVersion: "0.1"
id: APC-STORAGE-01
title: 安全的仓库存储
deliveryStatus: closed
assuranceLevel: integration_tested
workstreamId: domain
locked: false
objective: 实现可配置控制路径、原子校验写入、文件锁、备份、版本迁移钩子，以及 Work Item 和 Registry Store。
nonGoals: ["Git 事实", "命令编排"]
dependencies: ["APC-SCHEMA-01"]
contextRefs: ["schemas/config.schema.json", "schemas/execution.schema.json"]
allowedPaths: ["src/storage/**", "src/core/config.mjs", "tests/unit/storage*", "tests/integration/storage*"]
forbiddenPaths: [".agent-control/**", "src/git/**"]
acceptanceCriteria: ["并发写入保留 Registry", "写入失败保留原文件", "路径不能逃逸仓库", "不覆盖未知用户文件"]
requiredTests: ["npm test -- tests/unit/storage.test.mjs tests/integration/storage.test.mjs"]
rollback:
  strategy: revert_commit
---

# 安全的仓库存储

返回结构化执行报告；不得修改 Registry 或 Controller Decision。
