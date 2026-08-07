import assert from "node:assert/strict";
import test from "node:test";
import { validateExecution, validateExecutorReport, validateSchema } from "../../src/schema/validator.mjs";
import { createExecutionPolicySnapshot } from "../../src/core/policy-snapshot.mjs";

const validWorkItem = {
  schemaVersion: "0.1", id: "WI-AUTH-001", title: "Fix callback", deliveryStatus: "ready",
  assuranceLevel: "unverified", workstreamId: "backend", locked: false, objective: "Fix login callback",
  nonGoals: ["No database changes"], dependencies: [], contextRefs: ["src/auth/callback.mjs"],
  allowedPaths: ["src/auth/**"], forbiddenPaths: ["database/**"], acceptanceCriteria: ["Callback succeeds"],
  requiredTests: ["npm test -- auth"], rollback: { strategy: "revert_commit" },
};

const canonicalConfig = {
  schemaVersion: "0.1",
  project: { name: "Agent Project Control" },
  controlDir: ".agent-control",
  controller: { branchPrefix: "codex/" },
  execution: { maxConcurrent: 3, writeIsolation: "branch_and_worktree" },
  networkAccess: false,
};

const governanceConfig = {
  ...structuredClone(canonicalConfig),
  schemaVersion: "0.2",
  governance: { default: "standard", minimum: "minimal" },
};

test("valid fixtures pass", async () => {
  assert.equal((await validateSchema("config", canonicalConfig)).valid, true);
  assert.equal((await validateSchema("workItem", validWorkItem)).valid, true);
  assert.equal((await validateSchema("controllerDecision", { status: "accepted", actor: "controller", decidedAt: "2026-08-06T01:02:03.000Z", notes: "ok", verification: ["tests"] })).valid, true);
});

test("canonical config rejects unsafe or unsupported governance settings", async () => {
  const invalidVariants = [
    { controlDir: "../control" },
    { execution: { maxConcurrent: 0, writeIsolation: "branch_and_worktree" } },
    { controller: { branchPrefix: "../codex/" } },
    { execution: { maxConcurrent: 3, writeIsolation: "none" } },
  ];
  for (const changes of invalidVariants) {
    const config = { ...structuredClone(canonicalConfig), ...changes };
    assert.equal((await validateSchema("config", config)).valid, false, JSON.stringify(changes));
  }
});

test("config schemas preserve 0.1 while 0.2 accepts only supported governance profiles", async () => {
  assert.equal((await validateSchema("config", canonicalConfig)).valid, true);
  assert.equal((await validateSchema("config", governanceConfig)).valid, true);

  const legacyWithGovernance = { ...structuredClone(canonicalConfig), governance: { default: "minimal", minimum: "minimal" } };
  assert.equal((await validateSchema("config", legacyWithGovernance)).valid, false);

  for (const profile of ["enterprise", "custom"]) {
    const invalid = structuredClone(governanceConfig);
    invalid.governance.default = profile;
    assert.equal((await validateSchema("config", invalid)).valid, false, profile);
  }
});

test("Work Item 0.2 supports a bounded governance override while 0.1 rejects it", async () => {
  const legacyWithOverride = { ...structuredClone(validWorkItem), governanceProfile: "minimal" };
  assert.equal((await validateSchema("workItem", legacyWithOverride)).valid, false);

  for (const governanceProfile of [undefined, "minimal", "standard"]) {
    const item = { ...structuredClone(validWorkItem), schemaVersion: "0.2" };
    if (governanceProfile) item.governanceProfile = governanceProfile;
    assert.equal((await validateSchema("workItem", item)).valid, true, governanceProfile);
  }

  const unsupported = { ...structuredClone(validWorkItem), schemaVersion: "0.2", governanceProfile: "enterprise" };
  assert.equal((await validateSchema("workItem", unsupported)).valid, false);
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
    baseCommit: "abcdef1", startedAt: null, finishedAt: null,
    transitions: [{ from: "registered", to: "running", at: "2026-08-06T01:02:03.000Z", actor: "controller" }],
    evidence: null, controllerDecision: null,
  };
  assert.equal((await validateExecution(execution)).valid, true);
  execution.status = "verified";
  assert.equal((await validateExecution(execution)).valid, false);
});

test("read-only execution persists machine changes but cannot claim changed files", async () => {
  const execution = {
    schemaVersion: "0.1", executionId: "EXE-READ-002", workItemId: "WI-AUTH-001", executorType: "coding_agent",
    runtime: "codex", agentId: "agent-1", mode: "read-only", status: "evidence_returned", branch: null, worktree: null,
    baseCommit: "abcdef1", startedAt: "2026-08-06T01:00:00.000Z", finishedAt: null,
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
  assert.equal((await validateExecution(execution)).valid, true);
  execution.evidence.executorReport.claimedChangedFiles = ["src/file.mjs"];
  assert.equal((await validateExecution(execution)).valid, false);
});

test("read-only execution requires a baseline while keeping branch and worktree null", async () => {
  const execution = {
    schemaVersion: "0.1", executionId: "EXE-READ-BASE", workItemId: "WI-AUTH-001", executorType: "coding_agent",
    runtime: "codex", agentId: "agent-1", mode: "read-only", status: "registered", branch: null, worktree: null,
    baseCommit: "abcdef1", startedAt: null, finishedAt: null, transitions: [], evidence: null, controllerDecision: null,
  };
  assert.equal((await validateExecution(execution)).valid, true);
  execution.baseCommit = null;
  assert.equal((await validateExecution(execution)).valid, false);
  execution.baseCommit = "abcdef1";
  execution.branch = "codex/not-isolated";
  assert.equal((await validateExecution(execution)).valid, false);
});

test("Execution 0.2 requires a policy snapshot while 0.1 remains exact", async () => {
  const legacy = {
    schemaVersion: "0.1", executionId: "EXE-SNAPSHOT-001", workItemId: "WI-AUTH-001", executorType: "coding_agent",
    runtime: "codex", agentId: "agent-1", mode: "read-only", status: "registered", branch: null, worktree: null,
    baseCommit: "abcdef1", startedAt: null, finishedAt: null, transitions: [], evidence: null, controllerDecision: null,
  };
  assert.equal((await validateExecution(legacy)).valid, true);
  legacy.policySnapshot = createExecutionPolicySnapshot({ config: governanceConfig, workItem: validWorkItem });
  assert.equal((await validateExecution(legacy)).valid, false);

  const current = { ...structuredClone(legacy), schemaVersion: "0.2" };
  assert.equal((await validateExecution(current)).valid, true);
  delete current.policySnapshot;
  assert.equal((await validateExecution(current)).valid, false);
});

test("executor report cannot contain controller decision", async () => {
  const report = { summary: "done", claimedChangedFiles: [], risks: [], unresolvedIssues: [], rollback: "revert", controllerDecision: { status: "accepted" } };
  assert.equal((await validateExecutorReport(report)).valid, false);
});
