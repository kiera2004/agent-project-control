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
