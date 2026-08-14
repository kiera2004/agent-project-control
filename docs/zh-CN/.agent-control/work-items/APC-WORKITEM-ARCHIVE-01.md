---
schemaVersion: "0.1"
id: APC-WORKITEM-ARCHIVE-01
title: 限制活动 Work Item 读取并归档已完成历史
deliveryStatus: ready
assuranceLevel: unverified
workstreamId: experience
locked: false
objective: 将活动 Work Item 目录和默认接管/复盘视图限制在可控范围内，只移动明确选择的已关闭任务到不可变历史，同时保留可发现性并避免意外的大范围扫描。
nonGoals:
  - 自动删除或改写 Work Item 历史
  - 改变 Work Item 验收语义或 Evidence 规则
  - 数据库、网络、Dashboard 或全仓库源码扫描
  - 自动清理分支或 worktree
dependencies:
  - APC-REGISTRY-HOTCOLD-01
contextRefs:
  - src/storage/control-paths.mjs
  - src/storage/work-item-store.mjs
  - src/cli/work-item-command.mjs
  - src/cli/takeover-command.mjs
  - src/core/global-review.mjs
  - tests/integration/storage.test.mjs
  - tests/integration/takeover.test.mjs
allowedPaths:
  - src/storage/**
  - src/cli/**
  - src/core/**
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
  - 只读 dry-run 只识别可归档的已关闭 Work Item
  - 显式 apply 以原子方式写入不可变 Work Item 历史记录和索引
  - apply 不删除历史、不覆盖未知文件，也不归档活动或阻断任务
  - 默认 list、ready、takeover 和 review 只读取活动数据
  - 显式历史检查可以定位已归档 Work Item，且不扫描源码
  - 归档失败时保留原活动存储和可恢复备份
  - 必需测试与 npm run check 通过
requiredTests:
  - npm test -- tests/integration/storage.test.mjs tests/integration/takeover.test.mjs
  - npm run check
rollback:
  strategy: revert_commit
---

