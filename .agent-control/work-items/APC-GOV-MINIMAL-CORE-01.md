---
schemaVersion: "0.1"
id: APC-GOV-MINIMAL-CORE-01
title: Implement the Minimal governance flow core
deliveryStatus: implemented
assuranceLevel: integration_tested
workstreamId: domain
locked: false
objective: Implement the centralized Minimal policy and pure begin/finish flow
  that records an attributable baseline, enforces single-writer eligibility and
  escalation rules, checks changed-file boundaries, and caps assurance to
  recorded verification.
nonGoals:
  - Add project profile configuration or Work Item overrides
  - Add CLI commands or persistence migration
  - Launch an Agent or perform Git mutations
  - Support Enterprise
dependencies:
  - APC-GOV-STANDARD-01
contextRefs:
  - docs/governance-profiles.md
  - src/core/governance-policy.mjs
  - src/core/boundary.mjs
  - src/core/work-items.mjs
  - src/git/repository-facts.mjs
  - src/git/diff-facts.mjs
allowedPaths:
  - src/core/governance-policy.mjs
  - src/core/minimal-flow.mjs
  - tests/unit/governance-policy.test.mjs
  - tests/unit/minimal-flow.test.mjs
forbiddenPaths:
  - schemas/**
  - src/cli/**
  - src/storage/**
  - src/git/**
  - templates/**
  - package.json
  - package-lock.json
acceptanceCriteria:
  - Resolver returns a deeply immutable Minimal policy with genuinely reduced
    checkpoints
  - Minimal begin records branch HEAD dirty baseline and resolved policy version
    without creating an Execution
  - Active writers dependencies path conflicts high-risk paths and
    unattributable dirty baselines return explicit Standard escalation or stop
    results
  - Minimal finish exposes actual changed files and final dirty state and blocks
    boundary or forbidden-path violations
  - No verification evidence keeps assurance at unverified and recorded checks
    alone permit the matching assurance level
  - Flow functions are pure and never mutate Git Registry Work Items or caller
    inputs
requiredTests:
  - npm test -- tests/unit/governance-policy.test.mjs
    tests/unit/minimal-flow.test.mjs
  - npm run check
rollback:
  strategy: revert_commit
---
