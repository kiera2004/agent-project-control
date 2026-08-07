---
schemaVersion: "0.1"
id: APC-PUBLISH-01
title: 将 v0.1.0 发布到 GitHub 和 npm
deliveryStatus: in_progress
assuranceLevel: unverified
workstreamId: experience
locked: false
objective: 创建已授权的公开 GitHub 仓库，验证托管 CI，发布 npm 0.1.0，配置可信发布，创建对应的 GitHub Release，并验证使用者安装流程。
nonGoals:
  - 修改产品实现
  - 发布其他版本
  - 在仓库中保存凭据
dependencies:
  - APC-PUBLISH-CLOSEOUT-01
contextRefs:
  - package.json
  - .github/workflows/ci.yml
  - .github/workflows/publish.yml
  - README.md
allowedPaths: []
forbiddenPaths:
  - src/**
  - schemas/**
  - package.json
  - package-lock.json
acceptanceCriteria:
  - 公开 GitHub 仓库存在且 main 已推送
  - GitHub 跨平台 CI 成功
  - npm 上的 agent-project-control 0.1.0 已公开
  - npm Trusted Publishing 已配置且仓库中没有令牌
  - GitHub Release v0.1.0 存在
  - 可在全新临时仓库中从 GitHub 和 npm 安装
requiredTests:
  - npm run check
  - npm pack --dry-run
rollback:
  strategy: external_release_cannot_be_deleted_from_npm; deprecate_if_needed
---

# 发布 v0.1.0

本文件是英文 Work Item 的简体中文镜像；机器可读的英文原件仍是权威来源。
