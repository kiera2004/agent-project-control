---
schemaVersion: "0.1"
id: APC-SCHEMA-01
title: Generic domain schemas and lifecycle
deliveryStatus: in_progress
assuranceLevel: unverified
workstreamId: domain
locked: false
objective: Implement JSON Schemas and validation for Config, Work Item, Execution, Evidence, Controller Decision, paths, and legal lifecycle transitions.
nonGoals: ["Persistence", "Git inspection", "CLI workflows"]
dependencies: ["APC-FOUNDATION-01"]
contextRefs: [".agent-control/work-items/TEMPLATE.md", ".agent-control/quality-gates.yaml"]
allowedPaths: ["schemas/**", "src/schema/**", "src/core/constants.mjs", "src/core/lifecycle.mjs", "tests/unit/schema*", "tests/unit/lifecycle*"]
forbiddenPaths: [".agent-control/**", "src/git/**", "src/storage/**"]
acceptanceCriteria: ["Valid fixtures pass", "Illegal states fail", "Missing fields fail", "Illegal paths fail", "Executor cannot write Controller Decision"]
requiredTests: ["npm test -- tests/unit/schema.test.mjs tests/unit/lifecycle.test.mjs"]
rollback:
  strategy: revert_commit
---

# Generic domain schemas and lifecycle

Return a structured execution report; do not modify the Registry or Controller Decision.
