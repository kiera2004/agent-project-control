---
schemaVersion: "0.1"
id: APC-GOV-RELEASE-020-01
title: 将风险自适应治理发布为 0.2.0
deliveryStatus: implemented
assuranceLevel: e2e_tested
workstreamId: experience
locked: false
objective: 准备真实准确的 0.2.0 npm 与 GitHub Release，包含已评估的 Minimal/Standard 治理级别、双语文档、Skill 工作流和不可变策略快照。
nonGoals:
  - 实现 Enterprise
  - 在发布收口阶段修改运行时行为
  - 声称生产、商业或未观察平台验证
  - 保存 npm 或 GitHub 凭据
dependencies:
  - APC-GOV-DOCS-SKILL-01
contextRefs:
  - package.json
  - package-lock.json
  - README.md
  - docs/zh-CN/README.md
  - .github/workflows/publish.yml
  - tests/scenarios/publish-closeout.test.mjs
  - tests/scenarios/release.test.mjs
allowedPaths:
  - package.json
  - package-lock.json
  - README.md
  - docs/zh-CN/README.md
  - tests/scenarios/publish-closeout.test.mjs
  - tests/scenarios/release.test.mjs
  - tests/scenarios/localization.test.mjs
forbiddenPaths:
  - src/**
  - schemas/**
  - skill/**
  - templates/**
  - .github/**
acceptanceCriteria:
  - package 与 lockfile 版本严格为 0.2.0
  - CLI version 输出 0.2.0
  - 英文和中文 README 发布命令引用 v0.2.0，且不再把 npm 描述为等待首次发布
  - README 能力声明符合已评估的 Minimal/Standard 范围，并保持 Enterprise 不受支持
  - npm pack 只包含公开 allowlist，并包含软件包需要的运行时、Skill、模板、示例和中文镜像
  - 打包制品可离线安装并初始化临时 Git 仓库
  - 在标签推送、GitHub Release 或 npm 发布前全量检查通过
  - 不添加凭据、Token 或环境变量值
requiredTests:
  - npm test -- tests/scenarios/publish-closeout.test.mjs tests/scenarios/release.test.mjs tests/scenarios/localization.test.mjs
  - npm run check
  - npm pack --dry-run --ignore-scripts
rollback:
  strategy: revert_commit
---
