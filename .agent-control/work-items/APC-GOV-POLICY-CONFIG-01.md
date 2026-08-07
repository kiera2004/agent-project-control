---
schemaVersion: "0.1"
id: APC-GOV-POLICY-CONFIG-01
title: Add governance defaults minimums and Work Item overrides
deliveryStatus: implemented
assuranceLevel: integration_tested
workstreamId: domain
locked: false
objective: Introduce a backwards-compatible 0.2 configuration and Work Item
  schema for project governance default/minimum and per-Work-Item override, then
  resolve and clamp them centrally without rewriting 0.1 projects.
nonGoals:
  - Persist Execution policy snapshots
  - Add Minimal begin or finish CLI commands
  - Automatically rewrite existing project files
  - Support Enterprise
dependencies:
  - APC-GOV-MINIMAL-CORE-01
contextRefs:
  - docs/governance-profiles.md
  - schemas/config.schema.json
  - schemas/work-item.schema.json
  - src/core/config.mjs
  - src/core/governance-policy.mjs
  - templates/control-plane/config.yaml
  - templates/control-plane/work-items/TEMPLATE.md
allowedPaths:
  - schemas/config.schema.json
  - schemas/work-item.schema.json
  - src/core/config.mjs
  - src/core/governance-policy.mjs
  - templates/control-plane/config.yaml
  - templates/control-plane/work-items/TEMPLATE.md
  - docs/zh-CN/templates/control-plane/config.yaml
  - docs/zh-CN/templates/control-plane/work-items/TEMPLATE.md
  - tests/unit/schema.test.mjs
  - tests/unit/governance-policy.test.mjs
  - tests/unit/config.test.mjs
  - tests/integration/init.test.mjs
  - tests/scenarios/release.test.mjs
forbiddenPaths:
  - schemas/execution.schema.json
  - schemas/evidence.schema.json
  - src/cli/**
  - src/storage/**
  - package.json
  - package-lock.json
acceptanceCriteria:
  - Existing 0.1 config and Work Item documents remain valid and resolve to
    Standard when fields are absent
  - Version 0.2 config accepts only Minimal or Standard default and minimum and
    rejects Enterprise or unknown values
  - Version 0.2 Work Items may request only Minimal or Standard while 0.1
    documents reject new profile fields
  - Work Item override is clamped to the project minimum and strengthening to
    Standard is supported
  - Resolution metadata records requested default minimum override and final
    profile without mutating inputs
  - New init templates use schema 0.2 while preserving Standard behavior by
    default
  - English and Chinese Work Item templates remain equivalent
requiredTests:
  - npm test -- tests/unit/schema.test.mjs tests/unit/governance-policy.test.mjs
    tests/unit/config.test.mjs
  - npm test -- tests/integration/init.test.mjs
  - npm run check
rollback:
  strategy: revert_commit
---
