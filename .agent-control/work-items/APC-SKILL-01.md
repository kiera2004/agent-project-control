---
schemaVersion: "0.1"
id: APC-SKILL-01
title: Controller Skill
deliveryStatus: closed
assuranceLevel: integration_tested
workstreamId: experience
locked: false
objective: Implement a concise Agent Skill, progressive references, Codex metadata, and a strict Skill/CLI responsibility boundary.
nonGoals: ["Reimplementing CLI logic in prose", "Triggering on ordinary code questions"]
dependencies: ["APC-INIT-01", "APC-TAKEOVER-01", "APC-EVIDENCE-01", "APC-CLI-INTEGRATION-01"]
contextRefs: ["README.md", "schemas/execution.schema.json"]
allowedPaths: ["skill/**", "tests/scenarios/skill*"]
forbiddenPaths: [".agent-control/**", "src/**"]
acceptanceCriteria: ["Natural language drives the lifecycle", "Skill delegates facts to CLI", "Missing Work Item blocks code changes", "Bad evidence blocks promotion", "Nongovernance prompts do not trigger"]
requiredTests: ["npm test -- tests/scenarios/skill.test.mjs"]
rollback:
  strategy: revert_commit
---

# Controller Skill

Return a structured execution report; do not modify the Registry or Controller Decision.
