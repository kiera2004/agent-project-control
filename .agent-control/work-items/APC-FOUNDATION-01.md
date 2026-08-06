---
schemaVersion: "0.1"
id: APC-FOUNDATION-01
title: Project foundation
deliveryStatus: in_progress
assuranceLevel: unit_tested
workstreamId: foundation
locked: false
objective: Establish the independent npm package, executable CLI entry, base directories, test entry, formatting checks, help, and version output.
nonGoals: ["Implement domain commands", "Implement project governance behavior"]
dependencies: []
contextRefs: [".agent-control/config.yaml", ".agent-control/roadmap.yaml"]
allowedPaths: ["package.json", "package-lock.json", "bin/**", "src/cli/**", "tests/**"]
forbiddenPaths: [".agent-control/**", "skill/**", "schemas/**", "src/core/**", "src/git/**", "src/storage/**"]
acceptanceCriteria: ["npm test passes", "agent-control --help runs", "agent-control --version runs", "CLI runs on Windows"]
requiredTests: ["npm test", "node bin/agent-control.mjs --help", "node bin/agent-control.mjs --version"]
rollback:
  strategy: revert_commit
---

# Project foundation

Implement only the package and CLI shell. Use Node.js 20+, ESM, npm, and node:test. The runtime dependency contract requires exactly `yaml` and `ajv` as the minimal external dependencies.
