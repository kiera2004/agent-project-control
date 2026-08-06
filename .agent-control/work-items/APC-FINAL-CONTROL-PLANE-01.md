---
schemaVersion: "0.1"
id: APC-FINAL-CONTROL-PLANE-01
title: Final control-plane takeover cleanup
deliveryStatus: closed
assuranceLevel: integration_tested
workstreamId: governance
locked: false
objective: Ensure this completed repository passes doctor without APC
  installation warnings and takeover does not recommend action for terminal Work
  Items.
nonGoals:
  - Rewrite historical Execution evidence
  - Change active Work Item or active Execution classification
dependencies:
  - APC-RELEASE-01
contextRefs:
  - AGENTS.md
  - templates/AGENTS.fragment.md
  - src/cli/takeover-command.mjs
  - tests/integration/takeover.test.mjs
allowedPaths:
  - AGENTS.md
  - src/cli/takeover-command.mjs
  - tests/integration/takeover.test.mjs
  - tests/integration/doctor.test.mjs
forbiddenPaths:
  - .agent-control/execution-registry.json
  - .agent-control/work-items/**
acceptanceCriteria:
  - Doctor recognizes APC rules in this repository
  - Takeover excludes historical incomplete acceptance belonging to closed or
    cancelled Work Items
  - Active and nonterminal Work Item behavior is unchanged
  - Historical Evidence remains immutable
requiredTests:
  - npm test -- tests/integration/doctor.test.mjs
    tests/integration/takeover.test.mjs
  - npm test
rollback:
  strategy: revert_commit
---
