---
schemaVersion: "0.1"
id: APC-DOCS-ZH-CN-01
title: Add Chinese editions for English Markdown documentation
deliveryStatus: closed
assuranceLevel: integration_tested
workstreamId: experience
locked: false
objective: Add a faithful Simplified Chinese edition for every English-only
  Markdown document without changing machine-readable originals.
nonGoals:
  - Translate mixed Chinese AGENTS.md
  - Replace English source documents
  - Translate source code or machine data
dependencies:
  - APC-FINAL-CONTROL-PLANE-01
contextRefs:
  - README.md
  - skill/SKILL.md
  - skill/references/**
  - templates/**/*.md
  - .agent-control/reports/current-status.md
  - .agent-control/work-items/*.md
allowedPaths:
  - docs/zh-CN/**
  - tests/scenarios/localization.test.mjs
forbiddenPaths:
  - .agent-control/execution-registry.json
  - .agent-control/work-items/**
  - src/**
  - schemas/**
acceptanceCriteria:
  - Every English-only Markdown source has one mirrored Chinese edition
  - Chinese editions preserve commands paths identifiers YAML keys and technical
    semantics
  - English originals remain byte-for-byte unchanged
  - Chinese copies do not enter machine Work Item or Skill discovery paths
requiredTests:
  - npm test -- tests/scenarios/localization.test.mjs
  - npm test
rollback:
  strategy: revert_commit
---
