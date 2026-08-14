---
schemaVersion: "0.1"
id: APC-WORKITEM-ARCHIVE-01
title: Bound active Work Item reads and archive completed history
deliveryStatus: closed
assuranceLevel: integration_tested
workstreamId: experience
locked: false
objective: Keep the active Work Item directory and default takeover/review views
  bounded by moving only explicitly selected completed Work Items into immutable
  history, while preserving discoverability and preventing accidental broad
  scans.
nonGoals:
  - Automatic deletion or rewriting of Work Item history
  - Changing Work Item acceptance semantics or Evidence rules
  - Database, network, dashboard, or repository-wide source scanning
  - Automatic branch or worktree cleanup
dependencies:
  - APC-REGISTRY-HOTCOLD-01
contextRefs:
  - src/storage/control-paths.mjs
  - src/storage/work-item-store.mjs
  - src/cli/work-item-command.mjs
  - src/cli/takeover-command.mjs
  - src/core/global-review.mjs
  - tests/integration/storage.test.mjs
  - tests/integration/takeover.test.mjs
allowedPaths:
  - src/storage/**
  - src/cli/**
  - src/core/**
  - tests/unit/**
  - tests/integration/**
  - tests/scenarios/**
forbiddenPaths:
  - .agent-control/**
  - skill/**
  - docs/**
  - package.json
  - package-lock.json
  - examples/**
acceptanceCriteria:
  - A read-only dry-run identifies only closed Work Items eligible for archive
  - An explicit apply writes immutable Work Item history records and an index
    atomically
  - Apply never deletes history, overwrites unknown files, or archives
    active/blocked items
  - Default list, ready, takeover, and review remain bounded to active data
  - Explicit history inspection can locate archived Work Items without scanning
    source
  - Archive failure preserves the original active store and a recoverable backup
  - Required tests and npm run check pass
requiredTests:
  - npm test -- tests/integration/storage.test.mjs
    tests/integration/takeover.test.mjs
  - npm run check
rollback:
  strategy: revert_commit
---
