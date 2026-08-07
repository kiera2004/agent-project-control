---
schemaVersion: "0.1"
id: APC-PATCH-RELEASE-01
title: Publish doctor audit-history fix as v0.1.1
deliveryStatus: implemented
assuranceLevel: unit_tested
workstreamId: experience
locked: false
objective: Version, publish, and verify the doctor audit-history correction as
  the recommended v0.1.1 patch release.
nonGoals:
  - Add unrelated features
  - Rewrite v0.1.0 history
  - Store npm credentials
dependencies:
  - APC-DOCTOR-HISTORY-01
contextRefs:
  - package.json
  - package-lock.json
  - .github/workflows/publish.yml
  - .agent-control/reports/current-status.md
allowedPaths:
  - package.json
  - package-lock.json
  - tests/unit/cli.test.mjs
forbiddenPaths:
  - src/**
  - schemas/**
acceptanceCriteria:
  - package metadata version is 0.1.1
  - CLI version test follows package metadata without a hard-coded release number
  - hosted cross-platform CI succeeds for the release commit
  - npm latest resolves to agent-project-control 0.1.1
  - GitHub Release v0.1.1 succeeds through Trusted Publishing
  - a clean consumer repository installs 0.1.1 and doctor passes
requiredTests:
  - npm run check
  - npm pack --dry-run
rollback:
  strategy: deprecate_release_and_publish_a_higher_patch
---
