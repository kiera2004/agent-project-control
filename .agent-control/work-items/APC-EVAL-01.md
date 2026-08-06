---
schemaVersion: "0.1"
id: APC-EVAL-01
title: Controlled validation scenarios
deliveryStatus: in_progress
assuranceLevel: unverified
workstreamId: experience
locked: false
objective: Validate fourteen governance scenarios with isolated Node and Python
  example repositories, including one real controlled Codex loop.
nonGoals:
  - Network tests
  - Production claims
dependencies:
  - APC-SKILL-01
  - APC-STATUS-HANDOFF-01
  - APC-READONLY-CONTROL-PLANE-02
contextRefs:
  - .agent-control/quality-gates.yaml
  - .agent-control/execution-registry.json
  - skill/SKILL.md
allowedPaths:
  - package.json
  - tests/test-runner.mjs
  - tests/scenarios/**
  - tests/fixtures/**
  - examples/node-project/**
  - examples/python-project/**
forbiddenPaths:
  - .agent-control/**
  - src/**
acceptanceCriteria:
  - All fourteen named scenarios pass
  - Node example passes
  - Python example passes
  - Real Codex loop evidence is recorded without secrets
requiredTests:
  - npm test -- tests/scenarios
rollback:
  strategy: revert_commit
---

# Controlled validation scenarios

Cover initialization in new and existing repositories, takeover, read-only and isolated write execution, boundary violation, failed tests, missing commit, wrong base, dirty worktree, write conflicts, retry, false completion claims, and non-trigger prompts.
