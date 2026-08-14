---
schemaVersion: "0.1"
id: APC-REGISTRY-HOTCOLD-01
title: Add safe hot and cold Execution Registry storage
deliveryStatus: closed
assuranceLevel: integration_tested
workstreamId: domain
locked: false
objective: "Add a backward-compatible hot/cold Execution Registry foundation:
  keep active and recent executions in the hot Registry, provide an explicit
  dry-run/apply archive operation for terminal executions, preserve immutable
  history through an index and archive records, and keep default
  doctor/takeover/review behavior focused on hot data without deleting or
  rewriting history."
nonGoals:
  - Automatic deletion, compression, or destructive cleanup
  - Work Item archive migration
  - Rewriting old Evidence or changing acceptance semantics
  - Network access, dashboards, or a database
  - Automatic Git branch/worktree deletion
dependencies:
  - APC-CLI-GLOBAL-REVIEW-01
  - APC-TAKEOVER-POLICY-01
contextRefs:
  - src/storage/execution-registry-store.mjs
  - src/storage/control-paths.mjs
  - src/cli/execution-command.mjs
  - src/cli/main.mjs
  - src/core/executions.mjs
  - schemas/execution.schema.json
  - tests/integration/storage.test.mjs
  - tests/integration/executions.test.mjs
allowedPaths:
  - src/storage/**
  - src/cli/**
  - src/core/executions.mjs
  - src/core/config.mjs
  - schemas/execution.schema.json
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
  - Existing schema 0.1/0.2 registries remain readable without migration on read
  - Terminal history can be selected by an explicit archive dry-run without
    mutating files
  - Apply archive writes immutable archive records and an index using atomic
    validated storage, then removes only archived records from the hot Registry
  - Archive apply never deletes records, overwrites unknown files, or rewrites
    archived Evidence
  - Default hot Registry readers continue to expose active records and recent
    terminal records, while explicit history inspection can locate archived
    records
  - Archive failures preserve the original hot Registry and leave a recoverable
    backup
  - Doctor, takeover, review, and lifecycle behavior remain compatible
  - Required tests and npm run check pass
requiredTests:
  - npm test -- tests/integration/storage.test.mjs
    tests/integration/executions.test.mjs
  - npm run check
rollback:
  strategy: revert_commit
---
