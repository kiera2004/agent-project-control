---
schemaVersion: "0.1"
id: APC-NPM-PUBLISH-021-01
title: Publish documentation patch release 0.2.1 to npm
deliveryStatus: cancelled
assuranceLevel: unverified
workstreamId: release
locked: false
objective: Publish npm package version 0.2.1 containing the verified bilingual
  README refresh and current archive/review documentation.
nonGoals:
  - Runtime feature changes
  - GitHub source changes beyond the already-pushed main branch
  - Token or credential persistence
dependencies:
  - APC-DOCS-README-01
contextRefs:
  - package.json
  - package-lock.json
  - README.md
  - docs/zh-CN/README.md
allowedPaths:
  - package.json
  - package-lock.json
forbiddenPaths:
  - src/**
  - tests/**
  - .agent-control/**
  - skill/**
acceptanceCriteria:
  - package and lock versions are both 0.2.1
  - npm pack dry-run contains the updated README and runtime allowlist
  - npm test and npm run check pass
  - npm publish --access public succeeds without persisting credentials
rollback:
  strategy: npm_unpublish_not_allowed; publish is immutable, use a subsequent
    patch release
requiredTests:
  - npm test
  - npm run check
---
