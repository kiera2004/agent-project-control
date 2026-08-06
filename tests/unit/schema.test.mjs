import assert from "node:assert/strict";
import test from "node:test";
import { validateExecution, validateExecutorReport, validateSchema } from "../../src/schema/validator.mjs";

const validWorkItem = {
  schemaVersion: "0.1", id: "WI-AUTH-001", title: "Fix callback", deliveryStatus: "ready",
  assuranceLevel: "unverified", workstreamId: "backend", locked: false, objective: "Fix login callback",
  nonGoals: ["No database changes"], dependencies: [], contextRefs: ["src/auth/callback.mjs"],
  allowedPaths: ["src/auth/**"], forbiddenPaths: ["database/**"], acceptanceCriteria: ["Callback succeeds"],
  requiredTests: ["npm test -- auth"], rollback: { strategy: "revert_commit" },
};

test("valid fixtures pass", async () => {
  assert.equal((await validateSchema("config", { schemaVersion: "0.1", project: { name: "demo" }, controlDir: ".agent-control", maxConcurrentExecutions: 2 })).valid, true);
  assert.equal((await validateSchema("workItem", validWorkItem)).valid, true);
  assert.equal((await validateSchema("controllerDecision", { status: "accepted", actor: "controller", decidedAt: "2026-08-06T01:02:03.000Z", notes: "ok", verification: ["tests"] })).valid, true);
});

test("missing required fields fail", async () => {
  const { objective, ...incomplete } = validWorkItem;
  assert.equal((await validateSchema("workItem", incomplete)).valid, false);
});

test("absolute, parent, and Windows paths fail", async () => {
  for (const invalidPath of ["/etc/passwd", "../secret", "src/../secret", "C:/secret", "src\\secret"]) {
    const item = structuredClone(validWorkItem);
    item.allowedPaths = [invalidPath];
    assert.equal((await validateSchema("workItem", item)).valid, false, invalidPath);
  }
});

test("write execution requires isolation and validates transition history", async () => {
  const execution = {
    schemaVersion: "0.1", executionId: "EXE-001", workItemId: "WI-AUTH-001", executorType: "coding_agent",
    runtime: "codex", agentId: "agent-1", mode: "write", status: "running", branch: null, worktree: null,
    baseCommit: null, startedAt: null, finishedAt: null, transitions: [], evidence: null, controllerDecision: null,
  };
  assert.equal((await validateExecution(execution)).valid, false);
  execution.branch = "codex/wi-auth-001";
  execution.worktree = "C:/worktrees/wi-auth-001";
  execution.baseCommit = "abcdef1";
  execution.transitions = [{ from: "registered", to: "closed", at: "2026-08-06T01:02:03.000Z", actor: "controller" }];
  assert.equal((await validateExecution(execution)).valid, false);
});

test("execution status must match its transition history", async () => {
  const execution = {
    schemaVersion: "0.1", executionId: "EXE-READ-001", workItemId: "WI-AUTH-001", executorType: "coding_agent",
    runtime: "codex", agentId: "agent-1", mode: "read-only", status: "running", branch: null, worktree: null,
    baseCommit: null, startedAt: null, finishedAt: null,
    transitions: [{ from: "registered", to: "running", at: "2026-08-06T01:02:03.000Z", actor: "controller" }],
    evidence: null, controllerDecision: null,
  };
  assert.equal((await validateExecution(execution)).valid, true);
  execution.status = "verified";
  assert.equal((await validateExecution(execution)).valid, false);
});

test("read-only execution cannot contain changed files", async () => {
  const execution = {
    schemaVersion: "0.1", executionId: "EXE-READ-002", workItemId: "WI-AUTH-001", executorType: "coding_agent",
    runtime: "codex", agentId: "agent-1", mode: "read-only", status: "evidence_returned", branch: null, worktree: null,
    baseCommit: null, startedAt: "2026-08-06T01:00:00.000Z", finishedAt: null,
    transitions: [
      { from: "registered", to: "running", at: "2026-08-06T01:00:00.000Z", actor: "controller" },
      { from: "running", to: "evidence_returned", at: "2026-08-06T01:02:03.000Z", actor: "controller" },
    ],
    evidence: {
      machineFacts: { commit: null, commitExists: false, actualChangedFiles: ["src/file.mjs"], boundaryViolations: [], forbiddenPathViolations: [], baseCommitMatched: false, worktreeExists: true, worktreeClean: false, tests: [] },
      executorReport: { summary: "read", claimedChangedFiles: [], risks: [], unresolvedIssues: [], rollback: "" },
    },
    controllerDecision: null,
  };
  assert.equal((await validateExecution(execution)).valid, false);
});

test("executor report cannot contain controller decision", async () => {
  const report = { summary: "done", claimedChangedFiles: [], risks: [], unresolvedIssues: [], rollback: "revert", controllerDecision: { status: "accepted" } };
  assert.equal((await validateExecutorReport(report)).valid, false);
});
