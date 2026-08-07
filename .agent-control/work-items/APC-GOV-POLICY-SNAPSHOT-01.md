---
schemaVersion: "0.1"
id: APC-GOV-POLICY-SNAPSHOT-01
title: Persist Execution policy snapshots and enforce policy drift
deliveryStatus: implemented
assuranceLevel: integration_tested
workstreamId: domain
locked: false
objective: Resolve and persist an immutable policy snapshot for every new
  Standard Execution, use it throughout the lifecycle, create a fresh snapshot
  on retry, and expose or block active policy drift when project minimums
  change.
nonGoals:
  - Rewrite legacy 0.1 Execution history
  - Add Enterprise policies
  - Add remote audit or distributed locks
  - Change Minimal no-Execution event storage
dependencies:
  - APC-GOV-MINIMAL-CLI-01
contextRefs:
  - docs/governance-profiles.md
  - schemas/execution.schema.json
  - src/core/governance-policy.mjs
  - src/core/executions.mjs
  - src/cli/execution-command.mjs
  - src/cli/doctor-command.mjs
  - src/cli/takeover-command.mjs
allowedPaths:
  - schemas/execution.schema.json
  - src/core/policy-snapshot.mjs
  - src/core/executions.mjs
  - src/core/evidence.mjs
  - src/cli/execution-command.mjs
  - src/cli/doctor-command.mjs
  - src/cli/takeover-command.mjs
  - tests/unit/policy-snapshot.test.mjs
  - tests/unit/executions.test.mjs
  - tests/unit/evidence.test.mjs
  - tests/unit/schema.test.mjs
  - tests/integration/executions.test.mjs
  - tests/integration/doctor.test.mjs
  - tests/integration/takeover.test.mjs
  - tests/integration/takeover-test-helper.mjs
forbiddenPaths:
  - schemas/config.schema.json
  - schemas/work-item.schema.json
  - src/storage/**
  - templates/**
  - package.json
  - package-lock.json
acceptanceCriteria:
  - Legacy 0.1 Executions remain valid and are interpreted as standard at
    profile version 0.1.1 without rewriting
  - New CLI registrations create schema 0.2 Executions with an immutable
    snapshot containing resolver policy safety-floor dimensions resolution
    inputs timestamp and canonical SHA-256 config and Work Item revisions
  - Explicit Execution registration strengthens a Minimal selection to Standard
    and records the upgrade reason
  - collect test inspect decide and close derive policy from the Execution
    snapshot rather than current defaults or caller overrides
  - Retry creates a new Execution ID and fresh snapshot from current config and
    Work Item while preserving the prior snapshot
  - Raising project minimum above an active snapshot is reported by doctor and
    takeover and blocks acceptance until a compliant new Execution exists
  - Lowering defaults or minimums never weakens an active snapshot
  - Snapshot fields cannot mutate during lifecycle transitions
requiredTests:
  - npm test -- tests/unit/policy-snapshot.test.mjs
    tests/unit/executions.test.mjs tests/unit/evidence.test.mjs
    tests/unit/schema.test.mjs
  - npm test -- tests/integration/executions.test.mjs
    tests/integration/doctor.test.mjs tests/integration/takeover.test.mjs
  - npm run check
rollback:
  strategy: revert_commit
---
