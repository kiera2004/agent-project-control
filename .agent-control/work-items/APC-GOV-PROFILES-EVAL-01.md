---
schemaVersion: "0.1"
id: APC-GOV-PROFILES-EVAL-01
title: Evaluate risk-adaptive governance profiles
deliveryStatus: implemented
assuranceLevel: e2e_tested
workstreamId: experience
locked: false
objective: Validate Minimal and Standard governance selection, escalation,
  immutable policy snapshots, safety blockers, example projects, and one real
  controlled Codex loop before release documentation claims are updated.
nonGoals:
  - Implement Enterprise governance
  - Change production policy behavior while writing evaluations
  - Run network or live-service tests
  - Claim cross-platform support beyond available CI evidence
dependencies:
  - APC-GOV-MINIMAL-CLI-01
  - APC-GOV-POLICY-SNAPSHOT-01
contextRefs:
  - docs/governance-profiles.md
  - tests/scenarios/controlled-validation.test.mjs
  - tests/integration/minimal-work-item-command.test.mjs
  - tests/integration/executions.test.mjs
  - examples/node-project/package.json
  - examples/python-project/tests/test_arithmetic.py
allowedPaths:
  - tests/scenarios/governance-profiles.test.mjs
  - docs/evaluations/governance-profiles-0.2.md
  - docs/zh-CN/evaluations/governance-profiles-0.2.md
forbiddenPaths:
  - src/**
  - schemas/**
  - skill/**
  - templates/**
  - package.json
  - package-lock.json
  - examples/**
acceptanceCriteria:
  - A new 0.2 project can select Minimal while projects without settings remain
    Standard
  - Minimal begin and finish complete a clean single-Agent low-risk change
    without creating an Execution and assurance remains unverified
  - Project minimum clamps Work Item overrides and explicit Standard execution
    records a 0.2 immutable policy snapshot
  - Active writers dependencies path conflicts dirty or detached worktrees and
    high-risk paths upgrade or stop Minimal
  - Boundary violations test failures invalid commits base mismatches false
    completion claims and policy drift block Standard acceptance
  - Retry preserves prior history and creates a fresh policy snapshot
  - Enterprise is rejected and is not claimed as implemented
  - Node and Python example commands pass
  - The current controlled Codex implementation loop is recorded as evidence
    without secrets
  - English evaluation report has a Chinese mirror
requiredTests:
  - npm test -- tests/scenarios/governance-profiles.test.mjs
  - npm test --prefix examples/node-project
  - python -c "import sys,unittest; sys.path.insert(0,
    'examples/python-project');
    suite=unittest.defaultTestLoader.discover('examples/python-project/tests');
    result=unittest.TextTestRunner().run(suite); raise SystemExit(not
    result.wasSuccessful())"
  - npm run check
rollback:
  strategy: revert_commit
---
