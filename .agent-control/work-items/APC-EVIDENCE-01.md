---
schemaVersion: "0.1"
id: APC-EVIDENCE-01
title: Evidence verification
deliveryStatus: closed
assuranceLevel: integration_tested
workstreamId: domain
locked: false
objective: Collect machine Git facts, execute only registered requiredTests, enforce boundaries, and block unsafe acceptance.
nonGoals: ["Trusting executor claims", "Arbitrary shell execution"]
dependencies: ["APC-EXECUTION-01", "APC-GIT-01"]
contextRefs: [".agent-control/quality-gates.yaml", "schemas/evidence.schema.json"]
allowedPaths: ["src/core/evidence.mjs", "src/core/boundary.mjs", "tests/unit/evidence*", "tests/integration/evidence*"]
forbiddenPaths: [".agent-control/**"]
acceptanceCriteria: ["Fake commits are detected", "Git wins over claimed files", "Boundary violations block acceptance", "Failed tests block acceptance", "Dirty write worktree blocks acceptance"]
requiredTests: ["npm test -- tests/unit/evidence.test.mjs tests/integration/evidence.test.mjs"]
rollback:
  strategy: revert_commit
---

# Evidence verification

Return a structured execution report; do not modify the Registry or Controller Decision.
