---
schemaVersion: "0.1"
id: APC-STORAGE-01
title: Safe repository storage
deliveryStatus: closed
assuranceLevel: integration_tested
workstreamId: domain
locked: false
objective: Implement configurable control paths, atomic validated writes, locking, backup, version migration hooks, and Work Item and Registry stores.
nonGoals: ["Git facts", "Command orchestration"]
dependencies: ["APC-SCHEMA-01"]
contextRefs: ["schemas/config.schema.json", "schemas/execution.schema.json"]
allowedPaths: ["src/storage/**", "src/core/config.mjs", "tests/unit/storage*", "tests/integration/storage*"]
forbiddenPaths: [".agent-control/**", "src/git/**"]
acceptanceCriteria: ["Concurrent writes preserve Registry", "Failed writes preserve original", "Paths cannot escape repository", "Unknown user files are not overwritten"]
requiredTests: ["npm test -- tests/unit/storage.test.mjs tests/integration/storage.test.mjs"]
rollback:
  strategy: revert_commit
---

# Safe repository storage

Return a structured execution report; do not modify the Registry or Controller Decision.
