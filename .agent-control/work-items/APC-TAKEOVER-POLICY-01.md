---
schemaVersion: "0.1"
id: APC-TAKEOVER-POLICY-01
title: Make takeover evidence inspection consume captured policies safely
deliveryStatus: closed
assuranceLevel: integration_tested
workstreamId: experience
locked: false
objective: Fix Controller takeover so historical and current Execution evidence
  inspection consumes the captured resolved policy object without routing it
  through the profile request parser, while preserving policy drift and
  capability safety.
nonGoals:
  - Add Global Review or archive commands
  - Change governance profile semantics
  - Modify external consumer repositories
  - Weaken Evidence blockers or allow caller policy overrides
dependencies:
  - APC-SKILL-GOVERNANCE-03
contextRefs:
  - src/core/evidence.mjs
  - src/core/policy-snapshot.mjs
  - src/cli/takeover-command.mjs
  - tests/integration/takeover.test.mjs
  - tests/unit/evidence.test.mjs
allowedPaths:
  - src/core/evidence.mjs
  - src/core/policy-snapshot.mjs
  - src/cli/takeover-command.mjs
  - tests/integration/takeover.test.mjs
  - tests/unit/evidence.test.mjs
forbiddenPaths:
  - .agent-control/**
  - skill/**
  - schemas/**
  - package.json
  - package-lock.json
acceptanceCriteria:
  - takeover --json succeeds on the current repository
  - takeover consumes captured policy objects without capability override errors
  - policy drift remains reported when the current minimum is stronger
  - caller-provided capability overrides remain rejected
  - existing evidence acceptance blockers remain unchanged
  - required tests and npm run check pass
requiredTests:
  - npm test -- tests/integration/takeover.test.mjs tests/unit/evidence.test.mjs
  - npm run check
rollback:
  strategy: revert_commit
---
