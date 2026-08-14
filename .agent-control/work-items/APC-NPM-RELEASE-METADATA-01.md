---
schemaVersion: "0.1"
id: APC-NPM-RELEASE-METADATA-01
title: Align 0.2.1 release metadata and publish npm package
deliveryStatus: closed
assuranceLevel: integration_tested
workstreamId: release
locked: false
objective: Align package version, lockfile, release tests, and bilingual release
  references for 0.2.1, then publish the verified public npm package.
nonGoals:
  - Runtime feature changes
  - Destructive npm actions or credential persistence
dependencies:
  - APC-DOCS-README-01
contextRefs:
  - package.json
  - package-lock.json
  - tests/scenarios/release.test.mjs
  - README.md
  - docs/zh-CN/README.md
allowedPaths:
  - package.json
  - package-lock.json
  - tests/scenarios/release.test.mjs
  - README.md
  - docs/zh-CN/README.md
forbiddenPaths:
  - src/**
  - .agent-control/**
  - skill/**
  - examples/**
acceptanceCriteria:
  - All release metadata consistently identifies 0.2.1
  - npm test and npm run check pass
  - npm pack dry-run contains the expected public allowlist
  - npm publish --access public succeeds without persisting credentials
rollback:
  strategy: npm_unpublish_not_allowed; use a subsequent patch release
requiredTests:
  - npm test
  - npm run check
---
