---
schemaVersion: "0.1"
id: APC-STATUS-HANDOFF-01
title: Work Item status and handoff integration
deliveryStatus: closed
assuranceLevel: integration_tested
workstreamId: experience
locked: false
objective: Add an explicit Controller CLI command for legal Work Item delivery
  and assurance updates, and align the Skill handoff flow with it.
nonGoals:
  - Automatic product integration
  - Letting sub-agents update project status
  - Adding task-management features
dependencies:
  - APC-CLI-INTEGRATION-01
  - APC-SKILL-01
contextRefs:
  - src/cli/work-item-command.mjs
  - src/core/work-items.mjs
  - skill/SKILL.md
allowedPaths:
  - src/cli/work-item-command.mjs
  - src/cli/main.mjs
  - src/core/work-items.mjs
  - skill/SKILL.md
  - skill/references/controller-lifecycle.md
  - skill/references/work-item-contract.md
  - tests/integration/work-item*
  - tests/unit/work-items*
  - tests/scenarios/skill*
forbiddenPaths:
  - .agent-control/**
  - schemas/**
  - examples/**
acceptanceCriteria:
  - Controller can set delivery status and assurance level independently through
    the CLI
  - Illegal delivery transitions and assurance downgrades are rejected
  - Closed and cancelled Work Items are terminal
  - Accepted Execution does not silently close a Work Item
  - Skill updates in_progress after dispatch and implemented or higher only
    after accepted evidence
  - Retry and rejection never mark a Work Item complete
requiredTests:
  - npm test -- tests/integration/work-item-status.test.mjs
  - npm test -- tests/scenarios/skill.test.mjs
rollback:
  strategy: revert_commit
---

# Status and handoff repair

Keep delivery status and assurance separate. Use the existing atomic Work Item Store and do not add a general task manager.
