---
schemaVersion: "0.1"
id: APC-CROSS-PLATFORM-WORKTREE-01
title: 修复跨平台 Git worktree 身份匹配
deliveryStatus: closed
assuranceLevel: integration_tested
workstreamId: core
locked: false
objective: 让 Git worktree 查找兼容 macOS 文件系统别名和 Windows 路径大小写，从而让托管 CI 正确收集机器证据。
nonGoals:
  - 修改证据验收策略
  - 修改发布自动化
  - 增加非 Git 仓库支持
dependencies:
  - APC-PUBLISH-CLOSEOUT-01
contextRefs:
  - src/git/worktree-facts.mjs
  - src/git/repository-facts.mjs
  - tests/integration/git.test.mjs
  - tests/integration/evidence.test.mjs
allowedPaths:
  - src/git/worktree-facts.mjs
  - tests/integration/git.test.mjs
forbiddenPaths:
  - .agent-control/**
  - schemas/**
  - package.json
  - package-lock.json
acceptanceCriteria:
  - macOS 文件系统别名解析为同一个 worktree 身份
  - Windows worktree 路径比较不区分大小写
  - 现有 Linux Git facts 行为保持不变
  - Linux、macOS、Windows 上的 Node 20、22、24 托管 CI 全部通过
requiredTests:
  - npm test -- tests/integration/git.test.mjs
  - npm run check
rollback:
  strategy: revert_commit
---

# 跨平台 worktree 修复

本文件是英文 Work Item 的简体中文镜像；机器可读的英文原件仍是权威来源。
