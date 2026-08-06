import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { runExecutionCommand } from "../../src/cli/execution-command.mjs";
import { getControlPaths } from "../../src/storage/control-paths.mjs";
import { ExecutionRegistryStore } from "../../src/storage/execution-registry-store.mjs";
import { WorkItemStore } from "../../src/storage/work-item-store.mjs";

const NOW = () => new Date("2026-08-06T11:00:00.000Z");

function item(id) {
  return {
    schemaVersion: "0.1", id, title: id, deliveryStatus: "ready", assuranceLevel: "unverified",
    workstreamId: "test", locked: false, objective: id, nonGoals: [], dependencies: [], contextRefs: [],
    allowedPaths: ["src/feature/**"], forbiddenPaths: [], acceptanceCriteria: [], requiredTests: [],
    rollback: { strategy: "revert_commit" },
  };
}

function evidence() {
  return {
    machineFacts: {
      commit: "abcdef2", commitExists: true, actualChangedFiles: ["src/feature/index.mjs"],
      boundaryViolations: [], forbiddenPathViolations: [], baseCommitMatched: true,
      worktreeExists: true, worktreeClean: true, tests: [],
    },
    executorReport: { summary: "done", claimedChangedFiles: [], risks: [], unresolvedIssues: [], rollback: "revert" },
  };
}

test("CLI handler drives the persisted execution lifecycle without replacing history", async (t) => {
  const root = await mkdtemp(path.join(tmpdir(), "apc-executions-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const paths = getControlPaths(root);
  const registryStore = new ExecutionRegistryStore(paths);
  const workItemStore = new WorkItemStore(paths);
  await registryStore.create({
    schemaVersion: "0.1", authority: "controller", maxConcurrentExecutions: 3, executions: [],
  }, { actor: "controller" });
  await workItemStore.create(item("WI-FLOW-001"));
  const baseOptions = {
    paths, registryStore, workItemStore, io: { log() {} }, returnOnly: true, now: NOW,
    collector: async () => evidence(),
    inspector: async ({ machineFacts }) => ({
      acceptable: machineFacts.boundaryViolations.length === 0,
      verification: ["boundary clean"],
    }),
  };

  const registered = await runExecutionCommand([
    "register", "--execution-id", "EXE-FLOW-001", "--work-item", "WI-FLOW-001", "--mode", "write",
    "--runtime", "codex", "--agent-id", "agent-1", "--branch", "codex/flow",
    "--worktree", "C:/worktrees/flow", "--base-commit", "abcdef1",
  ], baseOptions);
  assert.equal(registered.status, "registered");
  await runExecutionCommand(["start", registered.executionId], baseOptions);
  await runExecutionCommand(["collect", registered.executionId], baseOptions);
  const inspected = await runExecutionCommand(["inspect", registered.executionId], baseOptions);
  assert.equal(inspected.execution.status, "verification_pending");
  await runExecutionCommand(["decide", registered.executionId, "--accept", "--notes", "verified"], baseOptions);
  await runExecutionCommand(["close", registered.executionId], baseOptions);

  const persisted = await registryStore.read();
  assert.equal(persisted.executions.length, 1);
  assert.equal(persisted.executions[0].status, "closed");
  assert.equal(persisted.executions[0].controllerDecision.status, "accepted");
  assert.deepEqual(persisted.executions[0].controllerDecision.verification, ["boundary clean"]);
  assert.deepEqual(persisted.executions[0].transitions.map(({ to }) => to), [
    "running", "evidence_returned", "verification_pending", "verified", "closed",
  ]);
});

test("persisted registration rejects locked and invalid-status Work Items", async (t) => {
  const root = await mkdtemp(path.join(tmpdir(), "apc-execution-guards-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const paths = getControlPaths(root);
  const registryStore = new ExecutionRegistryStore(paths);
  const workItemStore = new WorkItemStore(paths);
  await registryStore.create({
    schemaVersion: "0.1", authority: "controller", maxConcurrentExecutions: 3, executions: [],
  }, { actor: "controller" });
  await workItemStore.create({ ...item("WI-PLANNED-001"), deliveryStatus: "planned" });
  await workItemStore.create({ ...item("WI-LOCKED-001"), locked: true });
  const options = { paths, registryStore, workItemStore, io: { log() {} }, returnOnly: true };
  const registerArgs = (id) => [
    "register", "--execution-id", `EXE-${id}`, "--work-item", id, "--mode", "write",
    "--runtime", "codex", "--agent-id", "agent-1", "--branch", `codex/${id.toLowerCase()}`,
    "--worktree", `C:/worktrees/${id}`, "--base-commit", "abcdef1",
  ];
  await assert.rejects(runExecutionCommand(registerArgs("WI-PLANNED-001"), options), /from planned/);
  await assert.rejects(runExecutionCommand(registerArgs("WI-LOCKED-001"), options), /is locked/);
  assert.deepEqual((await registryStore.read()).executions, []);
});

test("CLI requires and persists a read-only starting HEAD baseline", async (t) => {
  const root = await mkdtemp(path.join(tmpdir(), "apc-readonly-baseline-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const paths = getControlPaths(root);
  const registryStore = new ExecutionRegistryStore(paths);
  const workItemStore = new WorkItemStore(paths);
  await registryStore.create({
    schemaVersion: "0.1", authority: "controller", maxConcurrentExecutions: 3, executions: [],
  }, { actor: "controller" });
  await workItemStore.create(item("WI-READ-001"));
  const options = { paths, registryStore, workItemStore, io: { log() {} }, returnOnly: true };
  const args = [
    "register", "--execution-id", "EXE-READ-001", "--work-item", "WI-READ-001", "--mode", "read-only",
    "--runtime", "codex", "--agent-id", "reader",
  ];
  await assert.rejects(runExecutionCommand(args, options), /requires --base-commit as the starting HEAD baseline/);
  const registered = await runExecutionCommand([...args, "--base-commit", "abcdef1"], options);
  assert.equal(registered.branch, null);
  assert.equal(registered.worktree, null);
  assert.equal(registered.baseCommit, "abcdef1");
  assert.equal((await registryStore.read()).executions[0].baseCommit, "abcdef1");
});

test("registration uses an honest deterministic agent ID when the flag is omitted", async (t) => {
  const root = await mkdtemp(path.join(tmpdir(), "apc-agent-fallback-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const paths = getControlPaths(root);
  const registryStore = new ExecutionRegistryStore(paths);
  const workItemStore = new WorkItemStore(paths);
  await registryStore.create({ schemaVersion: "0.1", authority: "controller", maxConcurrentExecutions: 1, executions: [] }, { actor: "controller" });
  await workItemStore.create(item("WI-AGENT-001"));
  const registered = await runExecutionCommand([
    "register", "--execution-id", "EXE-AGENT-001", "--work-item", "WI-AGENT-001", "--mode", "read-only",
    "--runtime", "codex", "--base-commit", "abcdef1",
  ], { paths, registryStore, workItemStore, returnOnly: true, io: { log() {} } });
  assert.equal(registered.agentId, "codex-unidentified");
  assert.equal((await registryStore.read()).executions[0].agentId, "codex-unidentified");
});

test("retry creates a second persisted execution for an in-progress Work Item", async (t) => {
  const root = await mkdtemp(path.join(tmpdir(), "apc-execution-retry-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const paths = getControlPaths(root);
  const registryStore = new ExecutionRegistryStore(paths);
  const workItemStore = new WorkItemStore(paths);
  await registryStore.create({
    schemaVersion: "0.1", authority: "controller", maxConcurrentExecutions: 3, executions: [],
  }, { actor: "controller" });
  await workItemStore.create({ ...item("WI-RETRY-001"), deliveryStatus: "in_progress" });
  const options = {
    paths, registryStore, workItemStore, io: { log() {} }, returnOnly: true, now: NOW,
    collector: async () => evidence(),
    inspector: async () => ({ acceptable: false, verification: ["retry needed"] }),
  };
  await runExecutionCommand([
    "register", "--execution-id", "EXE-RETRY-001", "--work-item", "WI-RETRY-001", "--mode", "write",
    "--runtime", "codex", "--agent-id", "agent-1", "--branch", "codex/retry-1",
    "--worktree", "C:/worktrees/retry-1", "--base-commit", "abcdef1",
  ], options);
  await runExecutionCommand(["start", "EXE-RETRY-001"], options);
  await runExecutionCommand(["collect", "EXE-RETRY-001"], options);
  await runExecutionCommand(["decide", "EXE-RETRY-001", "--retry"], options);
  const retried = await runExecutionCommand([
    "retry", "EXE-RETRY-001", "--execution-id", "EXE-RETRY-002", "--branch", "codex/retry-2",
    "--worktree", "C:/worktrees/retry-2", "--base-commit", "abcdef2",
  ], options);
  assert.equal(retried.status, "registered");
  const persisted = await registryStore.read();
  assert.deepEqual(persisted.executions.map(({ executionId }) => executionId), ["EXE-RETRY-001", "EXE-RETRY-002"]);
  assert.equal(persisted.executions[0].controllerDecision.status, "retry_required");
});
