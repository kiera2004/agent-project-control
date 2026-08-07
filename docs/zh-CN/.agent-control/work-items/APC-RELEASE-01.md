---
schemaVersion: "0.1"
id: APC-RELEASE-01
title: 对外发布
deliveryStatus: closed
assuranceLevel: e2e_tested
workstreamId: experience
locked: false
objective: 交付 README、许可证、安装说明、架构、示例、演示、发布元数据，以及与证据一致的限制说明。
nonGoals:
  - SaaS
  - Web UI
  - 未验证的平台或商业声明
dependencies:
  - APC-EVAL-01
contextRefs:
  - .agent-control/reports/current-status.md
  - package.json
allowedPaths:
  - README.md
  - LICENSE
  - .gitignore
  - package.json
  - examples/**
  - tests/scenarios/release*
forbiddenPaths:
  - .agent-control/**
  - src/**
  - skill/**
acceptanceCriteria:
  - 安装说明可用
  - 架构描述准确
  - 演示可复现
  - 限制说明明确
  - 能力声明与测试证据一致
requiredTests:
  - npm test
  - npm pack --dry-run
rollback:
  strategy: revert_commit
---

# 对外发布

返回结构化执行报告；不得修改 Registry 或 Controller Decision。
