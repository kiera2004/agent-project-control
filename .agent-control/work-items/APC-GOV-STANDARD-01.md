---
schemaVersion: "0.1"
id: APC-GOV-STANDARD-01
title: Implement the backwards-compatible Standard policy kernel
deliveryStatus: implemented
assuranceLevel: integration_tested
workstreamId: domain
locked: false
objective: Centralize the current v0.1.1 governance behavior as an immutable
  Standard policy and make core lifecycle modules consume resolved capabilities
  without changing existing CLI, schemas, persistence, or behavior.
nonGoals:
  - Enable Minimal configuration or commands
  - Add policy snapshots to persisted Executions
  - Design or claim Enterprise support
dependencies:
  - APC-GOV-PROFILES-RFC-01
contextRefs:
  - docs/governance-profiles.md
  - src/core/executions.mjs
  - src/core/evidence.mjs
  - src/core/work-items.mjs
  - tests/unit/executions.test.mjs
  - tests/unit/evidence.test.mjs
allowedPaths:
  - src/core/governance-policy.mjs
  - src/core/executions.mjs
  - src/core/evidence.mjs
  - tests/unit/governance-policy.test.mjs
  - tests/unit/executions.test.mjs
  - tests/unit/evidence.test.mjs
forbiddenPaths:
  - schemas/**
  - src/cli/**
  - src/storage/**
  - templates/**
  - package.json
  - package-lock.json
acceptanceCriteria:
  - One resolver returns a deeply immutable resolved Standard policy for
    projects with no profile settings
  - The policy describes every RFC dimension and the v0.1.1 Standard safety
    requirements
  - Unknown profiles including Minimal and Enterprise fail explicitly until
    implemented
  - Execution registration and evidence inspection consume policy capabilities
    rather than profile-name branches
  - Existing v0.1.1 execution and evidence behavior remains unchanged
  - Public APIs do not allow callers to weaken the Standard safety requirements
requiredTests:
  - npm test -- tests/unit/governance-policy.test.mjs
  - npm test -- tests/unit/executions.test.mjs tests/unit/evidence.test.mjs
  - npm run check
rollback:
  strategy: revert_commit
---
