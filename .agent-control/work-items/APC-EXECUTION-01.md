---
schemaVersion: "0.1"
id: APC-EXECUTION-01
title: Execution lifecycle
deliveryStatus: closed
assuranceLevel: integration_tested
workstreamId: domain
locked: false
objective: Implement register, start, collect, inspect, decide, close, and retry while preserving execution history and Controller-only decisions.
nonGoals: ["Running Coding Agents", "Automatic merging"]
dependencies: ["APC-SCHEMA-01", "APC-STORAGE-01", "APC-GIT-01", "APC-WORK-ITEM-01"]
contextRefs: ["schemas/execution.schema.json", "schemas/evidence.schema.json"]
allowedPaths: ["src/core/executions.mjs", "src/cli/execution-command.mjs", "tests/unit/executions*", "tests/integration/executions*"]
forbiddenPaths: [".agent-control/**"]
acceptanceCriteria: ["Work Item supports multiple executions", "History is immutable", "Write execution requires isolation", "Read-only execution has zero changes", "Only Controller decides"]
requiredTests: ["npm test -- tests/unit/executions.test.mjs tests/integration/executions.test.mjs"]
rollback:
  strategy: revert_commit
---

# Execution lifecycle

Return a structured execution report; do not modify the Registry or Controller Decision.
