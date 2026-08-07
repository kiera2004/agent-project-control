---
schemaVersion: "0.1"
id: APC-GOV-DOCS-SKILL-01
title: 记录并教授风险自适应治理
deliveryStatus: implemented
assuranceLevel: integration_tested
workstreamId: experience
locked: false
objective: 更新公开 README、治理规范、已安装 Controller Skill 和渐进式参考，使用户与 Agent 能正确选择 Minimal 或 Standard、安全升级，并理解基于证据的能力边界。
nonGoals:
  - 修改 CLI 或 Schema 行为
  - 实现或宣传 Enterprise
  - 修改发布版本或发布制品
dependencies:
  - APC-GOV-PROFILES-EVAL-01
contextRefs:
  - docs/governance-profiles.md
  - docs/evaluations/governance-profiles-0.2.md
  - README.md
  - skill/SKILL.md
  - skill/references/controller-lifecycle.md
  - skill/references/execution-contract.md
  - skill/references/evidence-policy.md
allowedPaths:
  - README.md
  - docs/zh-CN/README.md
  - docs/governance-profiles.md
  - docs/zh-CN/docs/governance-profiles.md
  - skill/SKILL.md
  - skill/references/**
  - docs/zh-CN/skill/SKILL.md
  - docs/zh-CN/skill/references/**
  - templates/AGENTS.fragment.md
  - docs/zh-CN/templates/AGENTS.fragment.md
  - tests/scenarios/skill.test.mjs
  - tests/scenarios/localization.test.mjs
  - tests/scenarios/release.test.mjs
forbiddenPaths:
  - src/**
  - schemas/**
  - package.json
  - package-lock.json
  - .github/**
acceptanceCriteria:
  - README 解释 Minimal 何时节省时间、何时必须使用 Standard，并提供有效的 0.2 配置与 CLI 示例
  - 治理文档状态与已经实现和评估的 0.2 行为一致，同时不改写 v0.1.1 历史
  - Skill 先运行 doctor 和 takeover，再解析 profile，然后选择 Minimal begin/finish 或完整 Standard Execution 生命周期
  - Skill 会针对风险、协作、脏或 detached、越界、测试和策略漂移条件自动升级或停止
  - Skill 不为成功的 Minimal 流程虚构 Execution，也不允许 Minimal 在无证据时提高 assurance
  - Standard 保持兼容默认值，Enterprise 明确不受支持
  - 英文 Markdown 变更具有同步的中文镜像
  - 文档能力声明引用本地评估范围，不声称未观察的平台或商业验证
requiredTests:
  - npm test -- tests/scenarios/skill.test.mjs tests/scenarios/localization.test.mjs tests/scenarios/release.test.mjs
  - npm run check
rollback:
  strategy: revert_commit
---
