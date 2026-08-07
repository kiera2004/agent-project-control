---
schemaVersion: "0.1"
id: APC-GOV-MINIMAL-CORE-01
title: 实现 Minimal 治理流程内核
deliveryStatus: implemented
assuranceLevel: integration_tested
workstreamId: domain
locked: false
objective: 实现集中式 Minimal 策略和纯函数 begin/finish 流程，记录可归因基线，执行单写入者资格与升级规则，检查变更文件边界，并将可信等级限制在已记录的验证范围内。
nonGoals:
  - 添加项目 profile 配置或 Work Item 覆盖
  - 添加 CLI 命令或持久化迁移
  - 启动 Agent 或执行 Git 修改
  - 支持 Enterprise
dependencies:
  - APC-GOV-STANDARD-01
contextRefs:
  - docs/governance-profiles.md
  - src/core/governance-policy.mjs
  - src/core/boundary.mjs
  - src/core/work-items.mjs
  - src/git/repository-facts.mjs
  - src/git/diff-facts.mjs
allowedPaths:
  - src/core/governance-policy.mjs
  - src/core/minimal-flow.mjs
  - tests/unit/governance-policy.test.mjs
  - tests/unit/minimal-flow.test.mjs
forbiddenPaths:
  - schemas/**
  - src/cli/**
  - src/storage/**
  - src/git/**
  - templates/**
  - package.json
  - package-lock.json
acceptanceCriteria:
  - Resolver 返回具有真实精简检查点的深度不可变 Minimal 策略
  - Minimal begin 记录 branch、HEAD、dirty baseline 和解析后的策略版本，且不创建 Execution
  - 活动写入者、依赖、路径冲突、高风险路径和不可归因脏基线返回明确的 Standard 升级或停止结果
  - Minimal finish 展示实际变更文件和最终脏状态，并阻止边界或 forbidden-path 违规
  - 没有验证证据时 assurance 保持 unverified，只有已记录检查才允许对应可信等级
  - 流程函数为纯函数，不修改 Git、Registry、Work Item 或调用者输入
requiredTests:
  - npm test -- tests/unit/governance-policy.test.mjs tests/unit/minimal-flow.test.mjs
  - npm run check
rollback:
  strategy: revert_commit
---
