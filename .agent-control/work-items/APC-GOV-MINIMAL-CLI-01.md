---
schemaVersion: "0.1"
id: APC-GOV-MINIMAL-CLI-01
title: Add the persisted Minimal begin and finish CLI flow
deliveryStatus: implemented
assuranceLevel: integration_tested
workstreamId: domain
locked: false
objective: Expose a no-Execution Minimal Work Item begin/finish flow that
  resolves project policy, records append-only policy and baseline events,
  gathers changed files from Git, enforces escalation and boundaries, and
  advances delivery honestly at unverified assurance.
nonGoals:
  - Run arbitrary verification commands in Minimal
  - Create or launch an Agent
  - Persist Execution policy snapshots
  - Automatically clean or mutate Git
  - Support Enterprise
dependencies:
  - APC-GOV-POLICY-CONFIG-01
contextRefs:
  - docs/governance-profiles.md
  - schemas/work-item.schema.json
  - src/cli/work-item-command.mjs
  - src/core/minimal-flow.mjs
  - src/core/governance-policy.mjs
  - src/core/work-items.mjs
  - src/git/repository-facts.mjs
  - src/git/diff-facts.mjs
allowedPaths:
  - schemas/work-item.schema.json
  - src/cli/work-item-command.mjs
  - src/cli/main.mjs
  - src/core/minimal-flow.mjs
  - src/core/work-items.mjs
  - tests/unit/minimal-flow.test.mjs
  - tests/unit/work-items-status.test.mjs
  - tests/integration/minimal-work-item-command.test.mjs
  - tests/integration/work-item-status.test.mjs
forbiddenPaths:
  - schemas/execution.schema.json
  - schemas/evidence.schema.json
  - src/git/**
  - src/storage/**
  - templates/**
  - package.json
  - package-lock.json
acceptanceCriteria:
  - work-item begin resolves config default minimum and Work Item override and
    refuses Standard with an explicit Execution-flow recommendation
  - Eligible Minimal begin records immutable policy metadata branch HEAD clean
    baseline and an append-only start event without creating an Execution
  - Begin returns upgrade_required for active writers dependencies conflicts or
    high-risk paths and stop_required for dirty or detached baselines
  - work-item finish derives machine changed files from the recorded HEAD and
    current worktree and blocks branch changes boundary violations and forbidden
    paths
  - Successful finish appends a result event and advances in_progress to
    implemented while assurance remains unverified without recorded checks
  - Failed or upgrade results preserve files and do not advance delivery or
    assurance
  - Only schema 0.2 Work Items can persist Minimal events and prior events are
    never rewritten
requiredTests:
  - npm test -- tests/unit/minimal-flow.test.mjs
    tests/unit/work-items-status.test.mjs
  - npm test -- tests/integration/minimal-work-item-command.test.mjs
    tests/integration/work-item-status.test.mjs
  - npm run check
rollback:
  strategy: revert_commit
---
