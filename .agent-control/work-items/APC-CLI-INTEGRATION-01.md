---
schemaVersion: "0.1"
id: APC-CLI-INTEGRATION-01
title: Complete CLI routing and test evidence persistence
deliveryStatus: closed
assuranceLevel: integration_tested
workstreamId: experience
locked: false
objective: Make every documented top-level command reachable, persist exact registered test results for later collection, and stop takeover from recommending superseded closed retry attempts.
nonGoals:
  - Adding new lifecycle states
  - Running an LLM agent from the CLI
  - Changing repository business files
dependencies:
  - APC-TAKEOVER-01
  - APC-EVIDENCE-01
contextRefs:
  - src/cli/main.mjs
  - src/cli/execution-command.mjs
  - src/core/executions.mjs
  - src/core/evidence.mjs
  - src/cli/takeover-command.mjs
allowedPaths:
  - package.json
  - src/cli/**
  - src/core/executions.mjs
  - src/core/evidence.mjs
  - schemas/execution.schema.json
  - tests/**
forbiddenPaths:
  - .agent-control/**
  - skill/**
  - examples/**
acceptanceCriteria:
  - init doctor takeover work-item and execution commands are reachable from the binary
  - help documents the command surface and unknown commands fail nonzero
  - execution test accepts only an exact requiredTests command after a literal double dash
  - test execution uses argument arrays with shell disabled and persists command exit code and timestamps
  - collect preserves persisted test results and acceptance requires every registered test
  - takeover ignores a closed retry_required attempt when a later accepted execution exists for the same Work Item
  - npm run check covers all JavaScript modules and passes
requiredTests:
  - npm test -- tests/integration/cli-routing.test.mjs
  - npm test -- tests/integration/execution-test-command.test.mjs
  - npm test -- tests/integration/takeover.test.mjs
rollback:
  strategy: revert_commit
---

# CLI integration repair

Use the existing stores, Evidence executor, and command modules. Do not duplicate lifecycle or Git logic in the router. Return a structured report; do not modify the control plane.
