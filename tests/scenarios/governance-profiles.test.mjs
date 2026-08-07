import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { runExecutionCommand } from "../../src/cli/execution-command.mjs";
import { runWorkItemCommand } from "../../src/cli/work-item-command.mjs";
import { inspectEvidence } from "../../src/core/evidence.mjs";
import {
  resolveGovernancePolicy,
  resolveGovernancePolicyForWorkItem,
} from "../../src/core/governance-policy.mjs";
import { evaluateMinimalEligibility } from "../../src/core/minimal-flow.mjs";
import { assertPolicySnapshotUnchanged } from "../../src/core/policy-snapshot.mjs";
import { getControlPaths } from "../../src/storage/control-paths.mjs";
import { ExecutionRegistryStore } from "../../src/storage/execution-registry-store.mjs";
import { WorkItemStore } from "../../src/storage/work-item-store.mjs";

const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const NOW = () => new Date("2026-08-07T12:00:00.000Z");
const CONFIG_STANDARD = Object.freeze({
  schemaVersion: "0.2",
  project: { name: "Governance Profile Evaluation" },
  controlDir: ".agent-control",
  controller: { branchPrefix: "codex/" },
  execution: { maxConcurrent: 3, writeIsolation: "branch_and_worktree" },
  networkAccess: false,
  governance: { default: "minimal", minimum: "standard" },
});

function item(id, overrides = {}) {
  return {
    schemaVersion: "0.2",
    id,
    title: id,
    deliveryStatus: "ready",
    assuranceLevel: "unverified",
    workstreamId: "evaluation",
    locked: false,
    objective: "Evaluate governance behavior",
    nonGoals: [],
    dependencies: [],
    contextRefs: ["src/feature.mjs"],
    allowedPaths: ["src/**"],
    forbiddenPaths: ["src/private/**"],
    acceptanceCriteria: [],
    requiredTests: [],
    rollback: { strategy: "revert_commit" },
    governanceProfile: "minimal",
    governanceEvents: [],
    ...overrides,
  };
}

function standardItem(id, overrides = {}) {
  const value = item(id, { schemaVersion: "0.1", ...overrides });
  delete value.governanceProfile;
  delete value.governanceEvents;
  return value;
}

function minimalHarness(workItem) {
  let record = { data: structuredClone(workItem), body: "" };
  let facts = {
    root: "C:/fixture",
    branch: "main",
    head: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    detached: false,
    clean: true,
    dirty: false,
  };
  const options = {
    returnOnly: true,
    config: { schemaVersion: "0.2", governance: { default: "minimal", minimum: "minimal" } },
    paths: {
      repositoryRoot: "C:/fixture",
      controlDir: ".agent-control",
      config: "C:/fixture/.agent-control/config.yaml",
    },
    workItemStore: {
      async read() { return structuredClone(record); },
      async list() { return [structuredClone(record)]; },
      async update(data, body) {
        record = { data: structuredClone(data), body };
        return structuredClone(record);
      },
    },
    executionRegistryStore: {
      async read() {
        return {
          schemaVersion: "0.1",
          authority: "controller",
          maxConcurrentExecutions: 1,
          executions: [],
        };
      },
    },
    getRepositoryFacts: async () => structuredClone(facts),
    getChangedFiles: async () => [".agent-control/work-items/WI-MINIMAL-EVAL.md", "src/feature.mjs"],
    now: NOW,
  };
  return {
    options,
    setFacts(update) { facts = { ...facts, ...update }; },
  };
}

function cleanEvidence(overrides = {}) {
  return {
    machineFacts: {
      commit: "bbbbbbb",
      commitExists: true,
      actualChangedFiles: ["src/feature.mjs"],
      boundaryViolations: [],
      forbiddenPathViolations: [],
      baseCommitMatched: true,
      worktreeExists: true,
      worktreeClean: true,
      tests: [],
      ...overrides,
    },
    executorReport: {
      summary: "done",
      claimedChangedFiles: ["src/feature.mjs"],
      risks: [],
      unresolvedIssues: [],
      rollback: "revert",
    },
  };
}

async function executionContext(t, workItem, config = CONFIG_STANDARD) {
  const root = await mkdtemp(path.join(tmpdir(), "apc-profile-eval-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const paths = getControlPaths(root);
  const registryStore = new ExecutionRegistryStore(paths);
  const workItemStore = new WorkItemStore(paths);
  await registryStore.create({
    schemaVersion: "0.1",
    authority: "controller",
    maxConcurrentExecutions: 3,
    executions: [],
  }, { actor: "controller" });
  await workItemStore.create(workItem);
  return {
    paths,
    registryStore,
    workItemStore,
    options: {
      paths,
      registryStore,
      workItemStore,
      config,
      returnOnly: true,
      io: { log() {} },
      now: NOW,
      collector: async () => cleanEvidence(),
      inspector: async () => ({ acceptable: false, verification: ["evaluation_retry"] }),
    },
  };
}

function registrationArgs(workItemId, executionId) {
  return [
    "register",
    "--execution-id", executionId,
    "--work-item", workItemId,
    "--mode", "write",
    "--runtime", "codex",
    "--branch", `codex/${executionId.toLowerCase()}`,
    "--worktree", `C:/worktrees/${executionId.toLowerCase()}`,
    "--base-commit", "aaaaaaa",
  ];
}

test("0.2 can select Minimal while absent settings remain Standard", () => {
  assert.equal(resolveGovernancePolicyForWorkItem({ config: {}, workItem: {} }).resolvedProfile, "standard");
  const selected = resolveGovernancePolicyForWorkItem({
    config: { governance: { default: "minimal", minimum: "minimal" } },
    workItem: item("WI-POLICY-EVAL"),
  });
  assert.equal(selected.resolvedProfile, "minimal");
});

test("Minimal clean single-Agent flow finishes without Execution at unverified assurance", async () => {
  const workItem = item("WI-MINIMAL-EVAL");
  const context = minimalHarness(workItem);
  const begun = await runWorkItemCommand(["begin", workItem.id], context.options);
  assert.equal(begun.status, "started");
  assert.equal(begun.executionCreated, false);
  context.setFacts({ dirty: true, clean: false });
  const finished = await runWorkItemCommand(["finish", workItem.id], context.options);
  assert.equal(finished.status, "finished");
  assert.equal(finished.executionCreated, false);
  assert.equal(finished.workItem.assuranceLevel, "unverified");
  assert.deepEqual(finished.actualChangedFiles, ["src/feature.mjs"]);
});

test("project minimum clamps overrides and Standard registration freezes a 0.2 snapshot", async (t) => {
  const workItem = item("WI-SNAPSHOT-EVAL");
  const selection = resolveGovernancePolicyForWorkItem({ config: CONFIG_STANDARD, workItem });
  assert.equal(selection.requested.workItemOverride, "minimal");
  assert.equal(selection.resolvedProfile, "standard");
  assert.equal(selection.clampedToMinimum, true);

  const registeredWorkItem = standardItem("WI-SNAPSHOT-STANDARD");
  const context = await executionContext(t, registeredWorkItem);
  const registered = await runExecutionCommand(
    registrationArgs(registeredWorkItem.id, "EXE-SNAPSHOT-EVAL"),
    context.options,
  );
  assert.equal(registered.schemaVersion, "0.2");
  assert.equal(registered.policySnapshot.schemaVersion, "0.1");
  const snapshot = structuredClone(registered.policySnapshot);
  const persistedExecution = (await context.registryStore.read()).executions[0];
  assert.deepEqual(persistedExecution.policySnapshot, snapshot);
  registered.policySnapshot.resolution.resolvedProfile = "minimal";
  assert.deepEqual((await context.registryStore.read()).executions[0].policySnapshot, snapshot);

  assert.doesNotThrow(() => assertPolicySnapshotUnchanged(
    persistedExecution,
    structuredClone(persistedExecution),
  ));
  const driftedExecution = structuredClone(persistedExecution);
  driftedExecution.policySnapshot.revisions.config.digest = "0".repeat(64);
  assert.throws(
    () => assertPolicySnapshotUnchanged(persistedExecution, driftedExecution),
    /immutable|drift|changed|digest|snapshot/iu,
  );
});

test("Minimal escalates risky coordination and stops unsafe baselines", () => {
  const policy = resolveGovernancePolicy("minimal");
  const base = {
    policy,
    workItem: item("WI-ELIGIBILITY-EVAL"),
    repositoryFacts: { branch: "main", head: "aaaaaaa", dirty: false },
  };
  const cases = [
    [{ activeWriters: [{ executionId: "EXE-ACTIVE" }] }, "active_writer"],
    [{ workItem: item("WI-DEP-EVAL", { dependencies: ["WI-OTHER"] }) }, "dependencies_require_coordination"],
    [{ pathConflicts: [{ workItemId: "WI-OTHER" }] }, "path_conflict"],
    [{ workItem: item("WI-RISK-EVAL", { allowedPaths: ["auth/**"] }) }, "high_risk_path"],
  ];
  for (const [input, reason] of cases) {
    const result = evaluateMinimalEligibility({ ...base, ...input });
    assert.equal(result.action, "escalate_standard");
    assert.ok(result.escalationReasons.includes(reason));
  }
  const dirty = evaluateMinimalEligibility({
    ...base,
    repositoryFacts: { branch: "main", head: "aaaaaaa", dirty: true },
  });
  assert.equal(dirty.action, "stop");
  const detached = evaluateMinimalEligibility({
    ...base,
    repositoryFacts: { branch: null, head: "aaaaaaa", dirty: false },
  });
  assert.equal(detached.action, "stop");
});

test("Standard safety and policy drift blockers prevent acceptance", async (t) => {
  const workItem = standardItem("WI-BLOCKER-EVAL", { requiredTests: ["node test.mjs"] });
  const evidence = cleanEvidence({
    commitExists: false,
    baseCommitMatched: false,
    boundaryViolations: ["docs/outside.md"],
    tests: [{
      command: ["node", "test.mjs"],
      exitCode: 1,
      startedAt: NOW().toISOString(),
      finishedAt: NOW().toISOString(),
    }],
  });
  evidence.executorReport.claimedChangedFiles = ["src/claimed-only.mjs"];
  const inspection = inspectEvidence({
    execution: { mode: "write" },
    workItem,
    ...evidence,
  });
  for (const blocker of [
    "invalid_commit",
    "base_commit_mismatch",
    "boundary_violation",
    "failed_test",
    "changed_file_claim_mismatch",
  ]) {
    assert.ok(inspection.verification.includes(blocker), blocker);
  }
  assert.equal(inspection.acceptable, false);

  const context = await executionContext(t, workItem);
  const registered = await runExecutionCommand(
    registrationArgs(workItem.id, "EXE-DRIFT-EVAL"),
    context.options,
  );
  const driftedExecution = structuredClone(registered);
  driftedExecution.policySnapshot.resolution.resolvedProfile = "minimal";
  assert.throws(
    () => assertPolicySnapshotUnchanged(registered, driftedExecution),
    /immutable|drift|changed|digest|snapshot/iu,
  );
});

test("retry preserves prior history and creates a fresh policy snapshot", async (t) => {
  const workItem = standardItem("WI-RETRY-EVAL", { deliveryStatus: "in_progress" });
  const context = await executionContext(t, workItem);
  await runExecutionCommand(registrationArgs(workItem.id, "EXE-RETRY-EVAL-1"), context.options);
  await runExecutionCommand(["start", "EXE-RETRY-EVAL-1"], context.options);
  await runExecutionCommand(["collect", "EXE-RETRY-EVAL-1"], context.options);
  await runExecutionCommand(["decide", "EXE-RETRY-EVAL-1", "--retry"], context.options);
  const original = structuredClone((await context.registryStore.read()).executions[0]);
  const retried = await runExecutionCommand([
    "retry", "EXE-RETRY-EVAL-1",
    "--execution-id", "EXE-RETRY-EVAL-2",
    "--branch", "codex/retry-eval-2",
    "--worktree", "C:/worktrees/retry-eval-2",
    "--base-commit", "bbbbbbb",
  ], {
    ...context.options,
    config: {
      ...structuredClone(CONFIG_STANDARD),
      governance: { default: "standard", minimum: "standard" },
    },
    now: () => new Date("2026-08-07T12:30:00.000Z"),
  });
  const persisted = await context.registryStore.read();
  assert.equal(retried.executionId, "EXE-RETRY-EVAL-2");
  assert.deepEqual(persisted.executions[0], original);
  assert.equal(persisted.executions[0].controllerDecision.status, "retry_required");
  assert.notDeepEqual(persisted.executions[1].policySnapshot, original.policySnapshot);
});

test("Enterprise remains explicitly unsupported", () => {
  assert.throws(() => resolveGovernancePolicy("enterprise"), /enterprise.*not supported/iu);
  assert.throws(
    () => resolveGovernancePolicyForWorkItem({
      config: { governance: { default: "enterprise", minimum: "minimal" } },
      workItem: {},
    }),
    /enterprise.*not supported/iu,
  );
});

test("bilingual reports record examples and the sanitized controlled loop", async () => {
  const english = await readFile(
    path.join(repositoryRoot, "docs", "evaluations", "governance-profiles-0.2.md"),
    "utf8",
  );
  const chinese = await readFile(
    path.join(repositoryRoot, "docs", "zh-CN", "evaluations", "governance-profiles-0.2.md"),
    "utf8",
  );
  for (const report of [english, chinese]) {
    assert.match(report, /EXE-20260807-014/u);
    assert.match(report, /EXE-20260807-015/u);
    assert.match(report, /EXE-20260807-016/u);
    assert.match(report, /retry_required/u);
    assert.match(report, /accepted/u);
    assert.match(report, /schemaVersion.*0\.2/isu);
    assert.match(report, /npm test --prefix examples\/node-project/u);
    assert.match(report, /python -c.*sys\.path\.insert\(0, 'examples\/python-project'\)/u);
    assert.match(report, /python -m unittest discover -s tests/u);
    assert.doesNotMatch(report, /agentId|AppData|[A-Z]:\\|API[_ -]?Key|password|token/iu);
  }
  assert.match(english, /Chinese mirror/iu);
  assert.match(chinese, /英文原文/u);
});
