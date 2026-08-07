---
schemaVersion: "0.1"
id: APC-FOUNDATION-01
title: 项目基础
deliveryStatus: closed
assuranceLevel: unit_tested
workstreamId: foundation
locked: false
objective: 建立独立 npm 软件包、可执行 CLI 入口、基础目录、测试入口、格式检查、帮助和版本输出。
nonGoals: ["实现领域命令", "实现项目治理行为"]
dependencies: []
contextRefs: [".agent-control/config.yaml", ".agent-control/roadmap.yaml"]
allowedPaths: ["package.json", "package-lock.json", "bin/**", "src/cli/**", "tests/**"]
forbiddenPaths: [".agent-control/**", "skill/**", "schemas/**", "src/core/**", "src/git/**", "src/storage/**"]
acceptanceCriteria: ["npm test 通过", "agent-control --help 可运行", "agent-control --version 可运行", "CLI 可在 Windows 上运行"]
requiredTests: ["npm test", "node bin/agent-control.mjs --help", "node bin/agent-control.mjs --version"]
rollback:
  strategy: revert_commit
---

# 项目基础

只实现软件包和 CLI 外壳。使用 Node.js 20+、ESM、npm 和 node:test。运行时依赖合同要求仅使用 `yaml` 和 `ajv` 作为最小外部依赖。
