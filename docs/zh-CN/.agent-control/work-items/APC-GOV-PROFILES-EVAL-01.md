---
schemaVersion: "0.1"
id: APC-GOV-PROFILES-EVAL-01
title: 评估风险自适应治理级别
deliveryStatus: implemented
assuranceLevel: e2e_tested
workstreamId: experience
locked: false
objective: 在更新发布文档中的能力声明前，验证 Minimal 与 Standard 的治理选择、自动升级、不可变策略快照、安全阻断、示例项目以及一次真实受控 Codex 闭环。
nonGoals:
  - 实现 Enterprise 治理
  - 在编写评估时修改生产策略行为
  - 运行网络或真实服务测试
  - 超出已有 CI 证据声明跨平台支持
dependencies:
  - APC-GOV-MINIMAL-CLI-01
  - APC-GOV-POLICY-SNAPSHOT-01
contextRefs:
  - docs/governance-profiles.md
  - tests/scenarios/controlled-validation.test.mjs
  - tests/integration/minimal-work-item-command.test.mjs
  - tests/integration/executions.test.mjs
  - examples/node-project/package.json
  - examples/python-project/tests/test_arithmetic.py
allowedPaths:
  - tests/scenarios/governance-profiles.test.mjs
  - docs/evaluations/governance-profiles-0.2.md
  - docs/zh-CN/evaluations/governance-profiles-0.2.md
forbiddenPaths:
  - src/**
  - schemas/**
  - skill/**
  - templates/**
  - package.json
  - package-lock.json
  - examples/**
acceptanceCriteria:
  - 新的 0.2 项目可以选择 Minimal，未配置治理级别的项目仍保持 Standard
  - Minimal begin 与 finish 可在不创建 Execution 的情况下完成干净、单 Agent、低风险变更，并保持 assurance 为 unverified
  - 项目最低级别会约束 Work Item 覆盖值，显式 Standard Execution 会记录不可变的 0.2 策略快照
  - 活动写执行、依赖、路径冲突、脏或 detached 工作树以及高风险路径会升级或停止 Minimal
  - 越界、测试失败、无效提交、base 不匹配、虚假完成声明和策略漂移会阻止 Standard 验收
  - 重试保留旧历史并创建新的策略快照
  - Enterprise 会被拒绝，且不声明已经实现
  - Node 与 Python 示例命令通过
  - 当前真实受控 Codex 实施闭环被记录为无密钥证据
  - 英文评估报告存在中文版镜像
requiredTests:
  - npm test -- tests/scenarios/governance-profiles.test.mjs
  - npm test --prefix examples/node-project
  - 'python -c "import sys,unittest; sys.path.insert(0, ''examples/python-project''); suite=unittest.defaultTestLoader.discover(''examples/python-project/tests''); result=unittest.TextTestRunner().run(suite); raise SystemExit(not result.wasSuccessful())"'
  - npm run check
rollback:
  strategy: revert_commit
---
