---
schemaVersion: "0.1"
id: APC-PATCH-RELEASE-01
title: 将 doctor 审计历史修复发布为 v0.1.1
deliveryStatus: implemented
assuranceLevel: unit_tested
workstreamId: experience
locked: false
objective: 将 doctor 审计历史修复进行版本化、发布和验证，使 v0.1.1 成为推荐的补丁版本。
nonGoals:
  - 增加无关功能
  - 改写 v0.1.0 历史
  - 保存 npm 凭据
dependencies:
  - APC-DOCTOR-HISTORY-01
contextRefs:
  - package.json
  - package-lock.json
  - .github/workflows/publish.yml
  - .agent-control/reports/current-status.md
allowedPaths:
  - package.json
  - package-lock.json
  - tests/unit/cli.test.mjs
forbiddenPaths:
  - src/**
  - schemas/**
acceptanceCriteria:
  - package metadata 版本为 0.1.1
  - CLI 版本测试跟随 package metadata，不写死发布版本号
  - 发布提交的托管跨平台 CI 成功
  - npm latest 解析为 agent-project-control 0.1.1
  - GitHub Release v0.1.1 通过 Trusted Publishing 成功
  - 全新的使用者仓库安装 0.1.1 且 doctor 通过
requiredTests:
  - npm run check
  - npm pack --dry-run
rollback:
  strategy: deprecate_release_and_publish_a_higher_patch
---

# v0.1.1 补丁发布

本文件是英文 Work Item 的简体中文镜像；机器可读的英文原件仍是权威来源。
