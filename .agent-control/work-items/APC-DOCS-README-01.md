---
schemaVersion: "0.1"
id: APC-DOCS-README-01
title: Refresh bilingual README for governance profiles and archive workflows
deliveryStatus: closed
assuranceLevel: integration_tested
workstreamId: experience
locked: false
objective: Rewrite the English README and synchronized Chinese edition so users
  can understand Minimal, Standard, and Enterprise governance profiles, bounded
  global review, Execution and Work Item archive workflows, installation,
  limitations, and the current verified release scope.
nonGoals:
  - New runtime or CLI behavior
  - Unverified platform, scale, or cross-platform claims
  - GitHub/npm publication metadata changes
  - Changes to FlowSocial or business data
dependencies:
  - APC-WORKITEM-ARCHIVE-01
contextRefs:
  - README.md
  - docs/zh-CN/README.md
  - skill/SKILL.md
  - src/cli/main.mjs
  - src/cli/review-command.mjs
  - src/cli/execution-command.mjs
  - src/cli/work-item-command.mjs
allowedPaths:
  - README.md
  - docs/zh-CN/README.md
forbiddenPaths:
  - .agent-control/**
  - src/**
  - schemas/**
  - skill/**
  - package.json
  - package-lock.json
  - examples/**
acceptanceCriteria:
  - README accurately documents the three governance profiles and their tradeoffs
  - README documents review and explicit archive commands without implying
    automatic cleanup
  - English and Chinese README content stays semantically synchronized
  - Installation, GitHub/npm usage, limitations, and verification claims are
    current and evidence-backed
  - npm run check passes with no unrelated file changes
rollback:
  strategy: revert_commit
requiredTests:
  - npm run check
---
