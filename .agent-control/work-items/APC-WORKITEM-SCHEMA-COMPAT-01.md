---
schemaVersion: "0.2"
id: APC-WORKITEM-SCHEMA-COMPAT-01
title: Fix Work Item 0.2 reader compatibility
deliveryStatus: closed
assuranceLevel: integration_tested
workstreamId: domain
locked: false
objective: Make the published reader accept its own schema 0.2 Work Item
  template while retaining backward-compatible reads for schema 0.1 Work Items
  without rewriting historical files.
nonGoals:
  - Changes to Execution, Config, or Evidence schemas
  - Automatic rewriting of existing Work Item files
  - FlowSocial changes or business data access
dependencies: []
contextRefs:
  - src/storage/work-item-store.mjs
  - src/storage/migrations.mjs
  - schemas/work-item.schema.json
  - templates/control-plane/work-items/TEMPLATE.md
  - tests/integration/work-items.test.mjs
  - tests/integration/storage.test.mjs
allowedPaths:
  - src/storage/work-item-store.mjs
  - src/storage/migrations.mjs
  - tests/unit/**
  - tests/integration/**
  - tests/scenarios/**
forbiddenPaths:
  - .agent-control/**
  - package.json
  - package-lock.json
  - skill/**
  - docs/**
acceptanceCriteria:
  - A fresh schema 0.2 Work Item can be created, read, listed, shown, and
    validated
  - Existing schema 0.1 Work Items remain readable without file rewriting
  - 0.2 governanceProfile and governanceEvents survive in-memory reads
  - Doctor, takeover, review, and Work Item lifecycle remain compatible
  - Regression tests reproduce the published 0.2.1 failure and pass after the fix
  - npm test and npm run check pass
rollback:
  strategy: revert_commit
requiredTests:
  - npm test -- tests/integration/work-items.test.mjs
    tests/integration/storage.test.mjs
  - npm run check
---
