---
schemaVersion: "0.1"
id: APC-EVAL-01
title: 受控验证场景
deliveryStatus: closed
assuranceLevel: e2e_tested
workstreamId: experience
locked: false
objective: 使用隔离的 Node 和 Python 示例仓库验证十四个治理场景，包括一个真实受控 Codex 闭环。
nonGoals:
  - 网络测试
  - 生产能力声明
dependencies:
  - APC-SKILL-01
  - APC-STATUS-HANDOFF-01
  - APC-READONLY-CONTROL-PLANE-02
contextRefs:
  - .agent-control/quality-gates.yaml
  - .agent-control/execution-registry.json
  - skill/SKILL.md
allowedPaths:
  - package.json
  - tests/run-tests.mjs
  - tests/scenarios/**
  - tests/fixtures/**
  - examples/node-project/**
  - examples/python-project/**
forbiddenPaths:
  - .agent-control/**
  - src/**
acceptanceCriteria:
  - 十四个指定场景全部通过
  - Node 示例通过
  - Python 示例通过
  - 真实 Codex 闭环证据已记录且不包含密钥
requiredTests:
  - npm test -- tests/scenarios
rollback:
  strategy: revert_commit
---

# 受控验证场景

覆盖新仓库和已有仓库初始化、接管、只读与隔离写执行、边界违规、测试失败、提交缺失、错误基线、脏 worktree、写入冲突、重试、虚假完成声明和不触发提示。
