---
schemaVersion: "0.1"
id: APC-GOV-PROFILES-RFC-01
title: Define adaptive governance profiles RFC
deliveryStatus: implemented
assuranceLevel: integration_tested
workstreamId: domain
locked: false
objective: Define the invariant safety floor, policy dimensions, Minimal and
  Standard presets, Enterprise design gate, resolution rules, and migration
  semantics for governance profiles.
nonGoals:
  - Implement runtime profile behavior
  - Claim Enterprise readiness
  - Add permissions or remote services
dependencies: []
contextRefs:
  - schemas/config.schema.json
  - schemas/work-item.schema.json
  - schemas/execution.schema.json
  - src/core/evidence.mjs
  - skill/SKILL.md
allowedPaths:
  - docs/governance-profiles.md
  - docs/zh-CN/docs/governance-profiles.md
forbiddenPaths:
  - src/**
  - schemas/**
  - package.json
  - package-lock.json
acceptanceCriteria:
  - RFC separates immutable safety invariants from configurable process policies
  - Standard is explicitly backward compatible with current behavior
  - Minimal has a concrete reduced command flow and evidence contract
  - project default minimum and Work Item override resolution are specified
  - policy snapshots upgrade and downgrade rules are specified
  - Enterprise remains gated on real usage feedback
  - English and Simplified Chinese editions are equivalent
requiredTests:
  - npm test -- tests/scenarios/localization.test.mjs
  - npm run check
rollback:
  strategy: revert_commit
---
