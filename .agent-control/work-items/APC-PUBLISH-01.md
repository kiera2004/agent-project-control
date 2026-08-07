---
schemaVersion: "0.1"
id: APC-PUBLISH-01
title: Publish v0.1.0 to GitHub and npm
deliveryStatus: in_progress
assuranceLevel: unverified
workstreamId: experience
locked: false
objective: Create the authorized public GitHub repository, verify hosted CI,
  publish npm version 0.1.0, configure trusted publishing, create the matching
  GitHub Release, and verify consumer installation.
nonGoals:
  - Modify product implementation
  - Publish another version
  - Store credentials in the repository
dependencies:
  - APC-PUBLISH-CLOSEOUT-01
contextRefs:
  - package.json
  - .github/workflows/ci.yml
  - .github/workflows/publish.yml
  - README.md
allowedPaths: []
forbiddenPaths:
  - src/**
  - schemas/**
  - package.json
  - package-lock.json
acceptanceCriteria:
  - Public GitHub repository exists and main is pushed
  - GitHub cross-platform CI succeeds
  - npm agent-project-control version 0.1.0 is public
  - npm Trusted Publishing is configured without a repository token
  - GitHub Release v0.1.0 exists
  - Installation from GitHub and npm succeeds in clean temporary repositories
requiredTests:
  - npm run check
  - npm pack --dry-run
rollback:
  strategy: external_release_cannot_be_deleted_from_npm; deprecate_if_needed
---
