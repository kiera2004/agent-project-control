---
schemaVersion: "0.1"
id: APC-SKILL-GOVERNANCE-03
title: Add adaptive governance cadence and global review to the Controller Skill
deliveryStatus: implemented
assuranceLevel: integration_tested
workstreamId: experience
locked: false
objective: Update the Agent Project Control Skill and its bilingual references
  so long-running projects periodically perform bounded Global Review, stop
  repeated local retries, select Minimal/Standard/Enterprise governance
  deliberately, and close out Execution and control-plane state without imposing
  Enterprise ceremony on small projects.
nonGoals:
  - Change the external FlowSocial or any consumer repository
  - Implement a new Coding Agent runtime or communication layer
  - Add automatic roadmap reprioritization, destructive cleanup, or automatic
    merging
  - Claim Enterprise runtime support before it is implemented and evaluated
dependencies:
  - APC-GOV-DOCS-SKILL-01
contextRefs:
  - skill/SKILL.md
  - skill/references/controller-lifecycle.md
  - skill/references/failure-handling.md
  - skill/references/evidence-policy.md
  - docs/governance-profiles.md
  - README.md
allowedPaths:
  - skill/SKILL.md
  - skill/references/**
  - docs/governance-profiles.md
  - docs/zh-CN/**
  - README.md
  - tests/scenarios/skill.test.mjs
  - tests/scenarios/localization.test.mjs
forbiddenPaths:
  - src/**
  - schemas/**
  - package.json
  - package-lock.json
  - .agent-control/**
  - examples/**
acceptanceCriteria:
  - Skill defines explicit Minimal, Standard, and Enterprise behavior without
    overclaiming unsupported Enterprise implementation
  - Skill defines bounded Global Review triggers and decisions
  - Skill defines a retry/local-fix circuit breaker and instructs the Controller
    to stop for review
  - Skill defines Execution and Work Item closeout plus control-plane commit
    reminders
  - Skill keeps facts and lifecycle enforcement in the CLI and does not
    reimplement Git or schema logic in prose
  - Small demo and non-governance prompts do not trigger the full governance loop
  - English Markdown changes have synchronized Chinese mirrors
  - Scenario and localization tests verify the new behavior and all existing
    checks pass
requiredTests:
  - npm test -- tests/scenarios/skill.test.mjs
    tests/scenarios/localization.test.mjs
  - npm run check
rollback:
  strategy: revert_commit
---
