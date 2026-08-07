---
schemaVersion: "0.1"
id: APC-TAKEOVER-01
title: 跨对话接管
deliveryStatus: closed
assuranceLevel: integration_tested
workstreamId: experience
locked: false
objective: 从控制面和 Git 事实生成文本及 JSON 接管摘要，且不扫描仓库源码。
nonGoals: ["读取旧聊天记录", "改变项目状态"]
dependencies: ["APC-WORK-ITEM-01", "APC-EXECUTION-01", "APC-EVIDENCE-01", "APC-READONLY-BASELINE-01"]
contextRefs: [".agent-control/roadmap.yaml", ".agent-control/reports/current-status.md"]
allowedPaths: ["src/cli/takeover-command.mjs", "tests/integration/takeover*"]
forbiddenPaths: [".agent-control/**"]
acceptanceCriteria: ["新 Controller 不需要旧聊天", "不扫描源码", "文本和 JSON 输出可用", "不把失败执行描述为完成"]
requiredTests: ["npm test -- tests/integration/takeover.test.mjs"]
rollback:
  strategy: revert_commit
---

# 跨对话接管

返回结构化执行报告；不得修改 Registry 或 Controller Decision。
