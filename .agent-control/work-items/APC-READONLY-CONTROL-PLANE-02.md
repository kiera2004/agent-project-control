---
schemaVersion: "0.1"
id: APC-READONLY-CONTROL-PLANE-02
title: Separate Controller mutations from read-only Agent evidence
deliveryStatus: closed
assuranceLevel: integration_tested
workstreamId: runtime
locked: false
objective: Prevent expected Controller Registry and bound Work Item persistence
  from self-polluting read-only Agent changed-file evidence while preserving Git
  baseline and boundary detection.
nonGoals:
  - Ignoring the entire control directory
  - Hiding committed HEAD changes
  - Weakening write Execution evidence
dependencies:
  - APC-EVIDENCE-01
  - APC-STATUS-HANDOFF-01
contextRefs:
  - src/core/evidence.mjs
  - src/cli/execution-command.mjs
  - src/storage/control-paths.mjs
  - tests/scenarios/controlled-validation.test.mjs
allowedPaths:
  - src/core/evidence.mjs
  - src/cli/execution-command.mjs
  - src/storage/control-paths.mjs
  - skill/references/evidence-policy.md
  - tests/integration/evidence*
  - tests/integration/execution-test-command*
  - tests/unit/evidence*
forbiddenPaths:
  - .agent-control/**
  - schemas/**
  - examples/**
acceptanceCriteria:
  - Default initialized read-only execution can collect clean evidence after
    Controller registration and status persistence
  - Only Registry artifacts and the bound Work Item persistence are excluded
    from Agent changed files
  - Other control-plane changes remain visible and violate boundaries
  - Any HEAD change after the read-only baseline remains blocked
  - Write evidence behavior is unchanged
requiredTests:
  - npm test -- tests/integration/evidence.test.mjs
  - npm test -- tests/integration/execution-test-command.test.mjs
rollback:
  strategy: revert_commit
---

# Read-only Controller mutation separation

Use explicit repository-relative Controller-owned paths supplied by the CLI. Never ignore the whole control directory.
