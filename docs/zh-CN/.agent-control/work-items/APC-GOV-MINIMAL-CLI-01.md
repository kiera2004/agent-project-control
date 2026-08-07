---
schemaVersion: "0.1"
id: APC-GOV-MINIMAL-CLI-01
title: 添加持久化的 Minimal begin/finish CLI 流程
deliveryStatus: implemented
assuranceLevel: integration_tested
workstreamId: domain
locked: false
objective: 提供不创建 Execution 的 Minimal Work Item begin/finish 流程，解析项目策略，记录追加式策略与基线事件，从 Git 获取变更文件，执行升级与边界规则，并以 unverified 可信等级诚实推进交付。
nonGoals:
  - 在 Minimal 中运行任意验证命令
  - 创建或启动 Agent
  - 持久化 Execution 策略快照
  - 自动清理或修改 Git
  - 支持 Enterprise
dependencies:
  - APC-GOV-POLICY-CONFIG-01
contextRefs:
  - docs/governance-profiles.md
  - schemas/work-item.schema.json
  - src/cli/work-item-command.mjs
  - src/core/minimal-flow.mjs
  - src/core/governance-policy.mjs
  - src/core/work-items.mjs
  - src/git/repository-facts.mjs
  - src/git/diff-facts.mjs
allowedPaths:
  - schemas/work-item.schema.json
  - src/cli/work-item-command.mjs
  - src/cli/main.mjs
  - src/core/minimal-flow.mjs
  - src/core/work-items.mjs
  - tests/unit/minimal-flow.test.mjs
  - tests/unit/work-items-status.test.mjs
  - tests/integration/minimal-work-item-command.test.mjs
  - tests/integration/work-item-status.test.mjs
forbiddenPaths:
  - schemas/execution.schema.json
  - schemas/evidence.schema.json
  - src/git/**
  - src/storage/**
  - templates/**
  - package.json
  - package-lock.json
acceptanceCriteria:
  - work-item begin 解析 Config 默认值、最低级别与 Work Item 覆盖，并在 Standard 下明确建议 Execution 流程
  - 合格的 Minimal begin 记录不可变的策略元数据、branch、HEAD 和干净基线，追加 start 事件且不创建 Execution
  - Begin 在活动写入、依赖、冲突或高风险路径下返回 upgrade_required，在脏或 detached 基线下返回 stop_required
  - work-item finish 从记录的 HEAD 与当前 worktree 推导机器变更文件，并阻止分支变化、边界违规和禁止路径
  - 成功 finish 追加结果事件并将 in_progress 推进到 implemented；没有验证记录时 assurance 保持 unverified
  - 失败或升级结果保留文件，不推进交付或可信等级
  - 只有 Schema 0.2 Work Item 可持久化 Minimal 事件，旧事件绝不重写
requiredTests:
  - npm test -- tests/unit/minimal-flow.test.mjs tests/unit/work-items-status.test.mjs
  - npm test -- tests/integration/minimal-work-item-command.test.mjs tests/integration/work-item-status.test.mjs
  - npm run check
rollback:
  strategy: revert_commit
---
