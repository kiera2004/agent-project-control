---
schemaVersion: "0.1"
id: APC-PUBLISH-CLOSEOUT-01
title: GitHub 与 npm 发布收口
deliveryStatus: closed
assuranceLevel: integration_tested
workstreamId: experience
locked: false
objective: 准备可复现的 GitHub 与 npm 发布界面，包括准确的仓库元数据、打包的中文文档、跨平台 CI 和安全发布说明。
nonGoals:
  - 未经用户授权和认证就发布
  - 声称未经验证的跨平台支持
  - 添加产品功能
dependencies:
  - APC-DOCS-ZH-CN-01
contextRefs:
  - package.json
  - README.md
  - docs/zh-CN/README.md
  - tests/scenarios/release.test.mjs
allowedPaths:
  - package.json
  - package-lock.json
  - README.md
  - docs/zh-CN/**
  - .github/**
  - tests/scenarios/release.test.mjs
  - tests/scenarios/publish-closeout.test.mjs
forbiddenPaths:
  - .agent-control/execution-registry.json
  - .agent-control/work-items/**
  - src/**
  - schemas/**
acceptanceCriteria:
  - 软件包元数据指向预期的 GitHub 仓库
  - npm 产物包含中英文用户文档
  - CI 在 Windows、macOS 和 Linux 上覆盖受支持的 Node 版本
  - 发布工作流不嵌入凭据
  - GitHub 和 npm 安装说明可复现，且限制说明保持明确
requiredTests:
  - npm test -- tests/scenarios/release.test.mjs tests/scenarios/publish-closeout.test.mjs
  - npm run check
  - npm pack --dry-run
rollback:
  strategy: revert_commit
---
