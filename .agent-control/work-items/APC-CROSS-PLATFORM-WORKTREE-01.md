---
schemaVersion: "0.1"
id: APC-CROSS-PLATFORM-WORKTREE-01
title: Fix cross-platform Git worktree identity matching
deliveryStatus: closed
assuranceLevel: integration_tested
workstreamId: core
locked: false
objective: Make Git worktree lookup reliable across macOS filesystem aliases and
  Windows path casing so hosted CI can collect machine evidence.
nonGoals:
  - Change evidence acceptance policy
  - Change release automation
  - Add non-Git repository support
dependencies:
  - APC-PUBLISH-CLOSEOUT-01
contextRefs:
  - src/git/worktree-facts.mjs
  - src/git/repository-facts.mjs
  - tests/integration/git.test.mjs
  - tests/integration/evidence.test.mjs
allowedPaths:
  - src/git/worktree-facts.mjs
  - tests/integration/git.test.mjs
forbiddenPaths:
  - .agent-control/**
  - schemas/**
  - package.json
  - package-lock.json
acceptanceCriteria:
  - macOS filesystem aliases resolve to the same worktree identity
  - Windows worktree path comparison is case-insensitive
  - Existing Linux Git fact behavior remains unchanged
  - Hosted CI passes on Linux macOS and Windows for Node 20 22 and 24
requiredTests:
  - npm test -- tests/integration/git.test.mjs
  - npm run check
rollback:
  strategy: revert_commit
---
