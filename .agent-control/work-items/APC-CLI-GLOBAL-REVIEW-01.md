---
schemaVersion: "0.1"
id: APC-CLI-GLOBAL-REVIEW-01
title: Add a bounded read-only Global Review CLI report
deliveryStatus: closed
assuranceLevel: integration_tested
workstreamId: experience
locked: false
objective: Add a read-only agent-control review command that derives bounded
  project-level governance signals from existing Work Items, Executions, Git
  facts, and control plane state, then recommends continue, integrate,
  reprioritize, freeze_local_fix, or request_user_decision without mutating
  project state.
nonGoals:
  - Archive or delete Registry and Work Item history
  - Automatically create Work Items, change roadmap priorities, or add quality
    gates
  - Scan the repository source tree or invoke an LLM Agent
  - Replace doctor, takeover, or Evidence inspection
  - Implement Enterprise runtime capabilities
dependencies:
  - APC-TAKEOVER-POLICY-01
  - APC-SKILL-GOVERNANCE-03
contextRefs:
  - src/cli/main.mjs
  - src/cli/takeover-command.mjs
  - src/core/work-items.mjs
  - src/core/executions.mjs
  - src/storage/execution-registry-store.mjs
  - src/storage/work-item-store.mjs
  - tests/integration/takeover.test.mjs
  - tests/integration/cli-routing.test.mjs
allowedPaths:
  - src/cli/**
  - src/core/**
  - src/storage/**
  - tests/unit/**
  - tests/integration/**
  - tests/scenarios/**
forbiddenPaths:
  - .agent-control/**
  - skill/**
  - schemas/**
  - package.json
  - package-lock.json
  - examples/**
acceptanceCriteria:
  - agent-control review and review --json are read-only and reachable from the
    binary
  - Review reports bounded signals for retry churn, path churn, gate growth
    inputs when available, implemented-to-integrated lag, active execution
    pressure, and dirty control-plane state
  - Review emits only the five bounded recommendations continue, integrate,
    reprioritize, freeze_local_fix, and request_user_decision
  - Review does not scan repository source or mutate Registry, Work Items, Git,
    or roadmap files
  - Review handles empty and historical-only control planes without presenting
    failure as completion
  - Existing doctor, takeover, lifecycle, and Evidence behavior remains unchanged
  - Required tests and npm run check pass
requiredTests:
  - npm test -- tests/integration/global-review.test.mjs
    tests/integration/cli-routing.test.mjs
  - npm run check
rollback:
  strategy: revert_commit
---
