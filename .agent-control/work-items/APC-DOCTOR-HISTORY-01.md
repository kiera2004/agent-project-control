---
schemaVersion: "0.1"
id: APC-DOCTOR-HISTORY-01
title: Preserve rejected read-only machine evidence in doctor
deliveryStatus: closed
assuranceLevel: integration_tested
workstreamId: core
locked: false
objective: Let doctor preserve terminal read-only machine-detected changes as
  valid audit history while still rejecting executor claims of modified files.
nonGoals:
  - Weaken Execution inspection
  - Remove historical Evidence
  - Change read-only acceptance rules
dependencies:
  - APC-PUBLISH-01
contextRefs:
  - src/cli/doctor-command.mjs
  - tests/integration/doctor.test.mjs
  - src/core/evidence.mjs
allowedPaths:
  - src/cli/doctor-command.mjs
  - tests/integration/doctor.test.mjs
forbiddenPaths:
  - .agent-control/**
  - schemas/**
  - package.json
  - package-lock.json
acceptanceCriteria:
  - doctor accepts preserved machine-detected changes in a rejected or closed
    read-only Execution
  - doctor rejects read-only executor reports that claim changed files
  - inspector acceptance blockers remain unchanged
requiredTests:
  - npm test -- tests/integration/doctor.test.mjs
  - npm run check
rollback:
  strategy: revert_commit
---
