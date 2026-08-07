---
schemaVersion: "0.1"
id: APC-CLI-INTEGRATION-01
title: 完成 CLI 路由和测试证据持久化
deliveryStatus: closed
assuranceLevel: integration_tested
workstreamId: experience
locked: false
objective: 使所有已记录的顶层命令均可访问，持久化完全一致的登记测试结果供后续收集，并阻止 takeover 推荐已被后续执行取代且已关闭的重试尝试。
nonGoals:
  - 添加新的生命周期状态
  - 从 CLI 运行 LLM Agent
  - 修改仓库业务文件
dependencies:
  - APC-TAKEOVER-01
  - APC-EVIDENCE-01
contextRefs:
  - src/cli/main.mjs
  - src/cli/execution-command.mjs
  - src/core/executions.mjs
  - src/core/evidence.mjs
  - src/cli/takeover-command.mjs
allowedPaths:
  - package.json
  - src/cli/**
  - src/core/executions.mjs
  - src/core/evidence.mjs
  - schemas/execution.schema.json
  - tests/**
forbiddenPaths:
  - .agent-control/**
  - skill/**
  - examples/**
acceptanceCriteria:
  - 可从二进制入口访问 init、doctor、takeover、work-item 和 execution 命令
  - help 记录命令表面，未知命令以非零退出码失败
  - execution test 仅在字面双短横线后接受与 requiredTests 完全一致的命令
  - 测试执行使用参数数组并禁用 Shell，且持久化命令、退出码和时间戳
  - collect 保留持久化测试结果，接受要求每条登记测试均存在
  - 同一 Work Item 存在后续已接受 Execution 时，takeover 忽略已关闭的 retry_required 尝试
  - npm run check 覆盖全部 JavaScript 模块并通过
requiredTests:
  - npm test -- tests/integration/cli-routing.test.mjs
  - npm test -- tests/integration/execution-test-command.test.mjs
  - npm test -- tests/integration/takeover.test.mjs
rollback:
  strategy: revert_commit
---

# CLI 集成修复

使用现有 Store、Evidence executor 和命令模块。不要在路由器中重复生命周期或 Git 逻辑。返回结构化报告；不得修改控制面。
