---
schemaVersion: "0.1"
id: APC-PUBLISH-CLOSEOUT-01
title: GitHub and npm publication closeout
deliveryStatus: closed
assuranceLevel: integration_tested
workstreamId: experience
locked: false
objective: Prepare a reproducible GitHub and npm release surface with accurate
  repository metadata, packaged Chinese documentation, cross-platform CI, and
  safe publication guidance.
nonGoals:
  - Publish without authenticated user authorization
  - Claim unverified cross-platform support
  - Add product features
dependencies:
  - APC-DOCS-ZH-CN-01
contextRefs:
  - package.json
  - README.md
  - docs/zh-CN/README.md
  - tests/scenarios/release.test.mjs
allowedPaths:
  - package.json
  - package-lock.json
  - README.md
  - docs/zh-CN/**
  - .github/**
  - tests/scenarios/release.test.mjs
  - tests/scenarios/publish-closeout.test.mjs
forbiddenPaths:
  - .agent-control/execution-registry.json
  - .agent-control/work-items/**
  - src/**
  - schemas/**
acceptanceCriteria:
  - Package metadata points to the intended GitHub repository
  - npm artifact includes English and Chinese user documentation
  - CI exercises supported Node versions on Windows macOS and Linux
  - Publication workflow does not embed credentials
  - GitHub and npm installation instructions are reproducible and limitations
    remain explicit
requiredTests:
  - npm test -- tests/scenarios/release.test.mjs
    tests/scenarios/publish-closeout.test.mjs
  - npm run check
  - npm pack --dry-run
rollback:
  strategy: revert_commit
---
