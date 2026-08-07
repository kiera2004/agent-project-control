---
schemaVersion: "0.1"
id: APC-GIT-01
title: Git 机器事实
deliveryStatus: closed
assuranceLevel: integration_tested
workstreamId: git
locked: false
objective: 实现一个使用参数数组的统一 Git 客户端，以及仓库、提交、Diff 和 worktree 事实，且不执行破坏性命令。
nonGoals: ["合并", "推送", "删除分支", "删除 worktree"]
dependencies: ["APC-FOUNDATION-01"]
contextRefs: [".agent-control/quality-gates.yaml"]
allowedPaths: ["src/git/**", "tests/unit/git*", "tests/integration/git*"]
forbiddenPaths: [".agent-control/**", "src/storage/**"]
acceptanceCriteria: ["变更文件准确", "可检测脏 worktree", "可检测不存在的提交", "Windows 路径标准化为斜杠", "拒绝破坏性 Git 命令"]
requiredTests: ["npm test -- tests/unit/git.test.mjs tests/integration/git.test.mjs"]
rollback:
  strategy: revert_commit
---

# Git 机器事实

返回结构化执行报告；不得修改 Registry 或 Controller Decision。
