---
schemaVersion: "0.1"
id: APC-RELEASE-01
title: Public release
deliveryStatus: in_progress
assuranceLevel: unverified
workstreamId: experience
locked: false
objective: Deliver README, license, installation, architecture, examples, demo,
  release metadata, and evidence-aligned limitations.
nonGoals:
  - SaaS
  - Web UI
  - Unsupported platform or commercial claims
dependencies:
  - APC-EVAL-01
contextRefs:
  - .agent-control/reports/current-status.md
  - package.json
allowedPaths:
  - README.md
  - LICENSE
  - .gitignore
  - package.json
  - examples/**
  - tests/scenarios/release*
forbiddenPaths:
  - .agent-control/**
  - src/**
  - skill/**
acceptanceCriteria:
  - Install instructions work
  - Architecture is accurate
  - Demo is reproducible
  - Limitations are explicit
  - Capability claims match test evidence
requiredTests:
  - npm test
  - npm pack --dry-run
rollback:
  strategy: revert_commit
---

# Public release

Return a structured execution report; do not modify the Registry or Controller Decision.
