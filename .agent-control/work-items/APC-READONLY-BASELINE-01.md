---
schemaVersion: "0.1"
id: APC-READONLY-BASELINE-01
title: Read-only execution baseline evidence
deliveryStatus: closed
assuranceLevel: integration_tested
workstreamId: domain
locked: false
objective: Persist and verify a starting Git commit for read-only executions so commits made during execution cannot evade zero-change enforcement.
nonGoals: ["Branch or worktree isolation for read-only executions", "Agent runtime changes"]
dependencies: ["APC-EXECUTION-01", "APC-EVIDENCE-01"]
contextRefs: ["schemas/execution.schema.json", "src/core/executions.mjs", "src/core/evidence.mjs"]
allowedPaths: ["schemas/execution.schema.json", "src/core/executions.mjs", "src/cli/execution-command.mjs", "src/core/evidence.mjs", "tests/unit/schema.test.mjs", "tests/unit/executions.test.mjs", "tests/unit/evidence.test.mjs", "tests/integration/executions.test.mjs", "tests/integration/evidence.test.mjs", "tests/integration/doctor.test.mjs"]
forbiddenPaths: [".agent-control/**", "src/git/**", "src/storage/**"]
acceptanceCriteria: ["Read-only registration persists a starting commit", "A new commit during execution is reported as changed files", "Working tree changes still block acceptance", "Write execution behavior remains compatible"]
requiredTests: ["npm test -- tests/unit/schema.test.mjs tests/unit/executions.test.mjs tests/unit/evidence.test.mjs tests/integration/executions.test.mjs tests/integration/evidence.test.mjs"]
rollback:
  strategy: revert_commit
---

# Read-only execution baseline evidence

Use the existing `baseCommit` field as a read-only observation baseline while keeping branch and worktree null. Update contract, lifecycle, collector, inspector, and compatibility tests together.
