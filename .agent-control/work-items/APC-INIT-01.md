---
schemaVersion: "0.1"
id: APC-INIT-01
title: Initialization and doctor
deliveryStatus: closed
assuranceLevel: integration_tested
workstreamId: experience
locked: false
objective: Implement safe init, dry-run, template installation, and a read-only doctor with file-specific diagnostics.
nonGoals: ["Work Item mutation", "Execution lifecycle"]
dependencies: ["APC-SCHEMA-01", "APC-STORAGE-01", "APC-GIT-01"]
contextRefs: ["templates/control-plane/config.yaml", "schemas/config.schema.json"]
allowedPaths: ["src/cli/init-command.mjs", "src/cli/doctor-command.mjs", "templates/AGENTS.fragment.md", "templates/control-plane/**", "tests/integration/init*", "tests/integration/doctor*"]
forbiddenPaths: [".agent-control/**"]
acceptanceCriteria: ["New repository initializes", "Existing control plane is preserved", "Dirty workspace is not cleaned", "Doctor is read-only", "Schema errors identify files"]
requiredTests: ["npm test -- tests/integration/init.test.mjs tests/integration/doctor.test.mjs"]
rollback:
  strategy: revert_commit
---

# Initialization and doctor

Return a structured execution report; do not modify the Registry or Controller Decision.
