---
schemaVersion: "0.1"
id: APC-DOCS-ZH-CN-01
title: 为英文 Markdown 文档添加中文版
deliveryStatus: closed
assuranceLevel: integration_tested
workstreamId: experience
locked: false
objective: 为每份纯英文 Markdown 文档添加忠实的简体中文版，同时不修改机器读取的英文原件。
nonGoals:
  - 翻译中英混合的 AGENTS.md
  - 替换英文源文档
  - 翻译源代码或机器数据
dependencies:
  - APC-FINAL-CONTROL-PLANE-01
contextRefs:
  - README.md
  - skill/SKILL.md
  - skill/references/**
  - templates/**/*.md
  - .agent-control/reports/current-status.md
  - .agent-control/work-items/*.md
allowedPaths:
  - docs/zh-CN/**
  - tests/scenarios/localization.test.mjs
forbiddenPaths:
  - .agent-control/execution-registry.json
  - .agent-control/work-items/**
  - src/**
  - schemas/**
acceptanceCriteria:
  - 每份纯英文 Markdown 原文均有一份镜像中文版
  - 中文版保留命令、路径、标识符、YAML 字段名和技术语义
  - 英文原件逐字节保持不变
  - 中文副本不会进入机器 Work Item 或 Skill 发现路径
requiredTests:
  - npm test -- tests/scenarios/localization.test.mjs
  - npm test
rollback:
  strategy: revert_commit
---
