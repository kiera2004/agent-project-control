---
schemaVersion: "0.1"
id: APC-WORK-ITEM-01
title: Work Item contracts
deliveryStatus: closed
assuranceLevel: integration_tested
workstreamId: domain
locked: false
objective: Implement Work Item create, validate, list, show, ready, dependency cycles, and active write-path conflict detection.
nonGoals: ["Execution evidence collection"]
dependencies: ["APC-SCHEMA-01", "APC-STORAGE-01"]
contextRefs: ["schemas/work-item.schema.json", ".agent-control/work-items/TEMPLATE.md"]
allowedPaths: ["src/core/work-items.mjs", "src/cli/work-item-command.mjs", "tests/unit/work-items*", "tests/integration/work-items*"]
forbiddenPaths: [".agent-control/**", "src/git/**"]
acceptanceCriteria: ["Cycles are detected", "Duplicate IDs are rejected", "Conflicting writes cannot both be ready", "Nonconflicting items can be parallel"]
requiredTests: ["npm test -- tests/unit/work-items.test.mjs tests/integration/work-items.test.mjs"]
rollback:
  strategy: revert_commit
---

# Work Item contracts

Return a structured execution report; do not modify the Registry or Controller Decision.
