---
schemaVersion: "0.1"
id: APC-GIT-01
title: Git machine facts
deliveryStatus: closed
assuranceLevel: integration_tested
workstreamId: git
locked: false
objective: Implement one argument-array Git client and repository, commit, diff, and worktree facts without destructive commands.
nonGoals: ["Merge", "Push", "Branch deletion", "Worktree deletion"]
dependencies: ["APC-FOUNDATION-01"]
contextRefs: [".agent-control/quality-gates.yaml"]
allowedPaths: ["src/git/**", "tests/unit/git*", "tests/integration/git*"]
forbiddenPaths: [".agent-control/**", "src/storage/**"]
acceptanceCriteria: ["Changed files are accurate", "Dirty worktrees are detected", "Missing commits are detected", "Windows paths normalize to slash", "Destructive Git commands are rejected"]
requiredTests: ["npm test -- tests/unit/git.test.mjs tests/integration/git.test.mjs"]
rollback:
  strategy: revert_commit
---

# Git machine facts

Return a structured execution report; do not modify the Registry or Controller Decision.
