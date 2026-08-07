import { execFile } from "node:child_process";
import { mkdtemp, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

import { initProject } from "../../src/cli/init-command.mjs";
import { resolveGovernancePolicy } from "../../src/core/governance-policy.mjs";

const execFileAsync = promisify(execFile);

export async function makeTakeoverRepository(controlDir = ".agent-control") {
  const directory = await mkdtemp(path.join(os.tmpdir(), "apc-takeover-"));
  await execFileAsync("git", ["init", "--quiet"], { cwd: directory });
  await execFileAsync("git", ["config", "user.email", "tests@example.invalid"], { cwd: directory });
  await execFileAsync("git", ["config", "user.name", "APC Tests"], { cwd: directory });
  await writeFile(path.join(directory, "README.md"), "fixture\n", "utf8");
  await execFileAsync("git", ["add", "README.md"], { cwd: directory });
  await execFileAsync("git", ["commit", "--quiet", "-m", "fixture"], { cwd: directory });
  await initProject({ cwd: directory, controlDir });
  return directory;
}

export function workItemSource({ id, status = "ready", dependencies = [], contextRefs = [], allowedPaths = [] }) {
  return `---
schemaVersion: "0.1"
id: ${id}
title: ${id} title
deliveryStatus: ${status}
assuranceLevel: unverified
workstreamId: general
locked: false
objective: Exercise takeover classification
nonGoals: []
dependencies: ${JSON.stringify(dependencies)}
contextRefs: ${JSON.stringify(contextRefs)}
allowedPaths: ${JSON.stringify(allowedPaths)}
forbiddenPaths: []
acceptanceCriteria: []
requiredTests: []
rollback:
  strategy: revert_commit
---
`;
}

export function execution({ id, workItemId, status = "registered", decision = null, evidence = null, mode = "read-only", policySnapshot = null }) {
  const path = ["failed", "closed"].includes(status) && decision?.status !== "accepted"
    ? ["registered", "running", "failed", "closed"]
    : ["registered", "running", "evidence_returned", "verification_pending", "verified", "closed"];
  const statusIndex = path.indexOf(status);
  const transitions = statusIndex < 1 ? [] : path.slice(1, statusIndex + 1).map((to, index) => ({
    from: path[index],
    to,
    at: `2026-08-06T00:00:0${index}Z`,
    actor: "controller",
  }));
  return {
    schemaVersion: policySnapshot ? "0.2" : "0.1",
    executionId: id,
    workItemId,
    executorType: "coding_agent",
    runtime: "codex",
    agentId: `agent-${id}`,
    mode,
    status,
    branch: mode === "write" ? `codex/${workItemId.toLowerCase()}` : null,
    worktree: mode === "write" ? `C:/worktrees/${workItemId.toLowerCase()}` : null,
    baseCommit: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    startedAt: status === "registered" ? null : "2026-08-06T00:00:00Z",
    finishedAt: ["closed", "failed", "cancelled"].includes(status) ? "2026-08-06T00:01:00Z" : null,
    transitions,
    evidence,
    controllerDecision: decision,
    ...(policySnapshot ? { policySnapshot } : {}),
  };
}

export function minimalPolicySnapshot() {
  const policy = resolveGovernancePolicy("minimal");
  return {
    schemaVersion: "0.1",
    resolverVersion: "0.2.0",
    resolvedAt: "2026-08-06T00:00:00Z",
    inputs: {
      projectDefault: "minimal",
      projectMinimum: "minimal",
      workItemOverride: null,
      effectiveProfile: "minimal",
    },
    resolution: {
      selectedProfile: "minimal",
      resolvedProfile: "minimal",
      clampedToMinimum: false,
      strengthenedForExecution: false,
      reason: null,
    },
    policy: {
      schemaVersion: policy.schemaVersion,
      profile: policy.profile,
      profileVersion: policy.profileVersion,
      safetyFloorVersion: policy.safetyFloorVersion,
      dimensions: structuredClone(policy.dimensions),
      safetyFloor: structuredClone(policy.safetyFloor),
      capabilities: structuredClone(policy.capabilities),
    },
    revisions: {
      config: { algorithm: "sha256", digest: "a".repeat(64) },
      workItem: { algorithm: "sha256", digest: "b".repeat(64) },
    },
  };
}

export function validReadOnlyEvidence(overrides = {}) {
  return {
    machineFacts: {
      commit: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      commitExists: true,
      actualChangedFiles: [],
      boundaryViolations: [],
      forbiddenPathViolations: [],
      baseCommitMatched: true,
      worktreeExists: false,
      worktreeClean: true,
      tests: [],
      ...overrides,
    },
    executorReport: {
      summary: "Read-only review",
      claimedChangedFiles: [],
      risks: [],
      unresolvedIssues: [],
      rollback: "No changes",
    },
  };
}
