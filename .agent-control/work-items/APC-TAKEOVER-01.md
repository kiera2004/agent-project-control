---
schemaVersion: "0.1"
id: APC-TAKEOVER-01
title: Cross-conversation takeover
deliveryStatus: closed
assuranceLevel: integration_tested
workstreamId: experience
locked: false
objective: Produce text and JSON takeover briefs from control-plane and Git facts without scanning repository source.
nonGoals: ["Reading old chat history", "Changing project state"]
dependencies: ["APC-WORK-ITEM-01", "APC-EXECUTION-01", "APC-EVIDENCE-01", "APC-READONLY-BASELINE-01"]
contextRefs: [".agent-control/roadmap.yaml", ".agent-control/reports/current-status.md"]
allowedPaths: ["src/cli/takeover-command.mjs", "tests/integration/takeover*"]
forbiddenPaths: [".agent-control/**"]
acceptanceCriteria: ["New Controller needs no old chat", "Source is not scanned", "Text and JSON work", "Failed executions are not described as complete"]
requiredTests: ["npm test -- tests/integration/takeover.test.mjs"]
rollback:
  strategy: revert_commit
---

# Cross-conversation takeover

Return a structured execution report; do not modify the Registry or Controller Decision.
