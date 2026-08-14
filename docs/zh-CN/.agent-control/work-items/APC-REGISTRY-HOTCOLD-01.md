---
schemaVersion: "0.1"
id: APC-REGISTRY-HOTCOLD-01
title: 增加安全的 Execution Registry 热冷分层存储
deliveryStatus: in_progress
assuranceLevel: unverified
workstreamId: domain
locked: false
objective: 增加向后兼容的 Execution Registry 热冷分层基础：活动和近期执行保留在热 Registry，终态执行通过显式 dry-run/apply 归档，使用索引和归档记录保存不可变历史，并让默认 doctor、takeover、review 聚焦热数据，同时不删除或重写历史。
nonGoals:
  - 不自动删除、压缩或执行破坏性清理
  - 不迁移 Work Item 归档
  - 不重写旧 Evidence 或改变验收语义
  - 不增加网络、Dashboard 或数据库
  - 不自动删除 Git 分支或 worktree
dependencies:
  - APC-CLI-GLOBAL-REVIEW-01
  - APC-TAKEOVER-POLICY-01
contextRefs:
  - src/storage/execution-registry-store.mjs
  - src/storage/control-paths.mjs
  - src/cli/execution-command.mjs
  - src/cli/main.mjs
  - src/core/executions.mjs
  - schemas/execution.schema.json
  - tests/integration/storage.test.mjs
  - tests/integration/executions.test.mjs
allowedPaths:
  - src/storage/**
  - src/cli/**
  - src/core/executions.mjs
  - src/core/config.mjs
  - schemas/execution.schema.json
  - tests/unit/**
  - tests/integration/**
  - tests/scenarios/**
forbiddenPaths:
  - .agent-control/**
  - skill/**
  - docs/**
  - package.json
  - package-lock.json
  - examples/**
acceptanceCriteria:
  - 读取时无需迁移即可兼容 schema 0.1/0.2 Registry
  - 可通过显式 archive dry-run 选择终态历史且不修改文件
  - apply 使用原子校验存储写入不可变归档记录和索引，再从热 Registry 移出选中的终态记录
  - apply 不删除记录、不覆盖未知文件、不重写归档 Evidence
  - 默认热 Registry 读取继续暴露活动和近期终态记录，显式历史检查可以定位归档记录
  - 归档失败保留原热 Registry 和可恢复备份
  - doctor、takeover、review 和生命周期行为保持兼容
  - 必需测试和 npm run check 通过
requiredTests:
  - npm test -- tests/integration/storage.test.mjs tests/integration/executions.test.mjs
  - npm run check
rollback:
  strategy: revert_commit
---
