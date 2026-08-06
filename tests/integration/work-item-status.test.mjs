import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

import { runExecutionCommand } from "../../src/cli/execution-command.mjs";
import { runWorkItemCommand } from "../../src/cli/work-item-command.mjs";
import { getControlPaths } from "../../src/storage/control-paths.mjs";
import { ExecutionRegistryStore } from "../../src/storage/execution-registry-store.mjs";
import { WorkItemStore } from "../../src/storage/work-item-store.mjs";

function item(id, overrides = {}) {
  return {
    schemaVersion: "0.1", id, title: id, deliveryStatus: "ready", assuranceLevel: "unverified",
    workstreamId: "test", locked: false, objective: id, nonGoals: [], dependencies: [], contextRefs: [],
    allowedPaths: ["src/feature/**"], forbiddenPaths: [], acceptanceCriteria: [], requiredTests: [],
    rollback: { strategy: "revert_commit" }, ...overrides,
  };
}

async function fixture(t) {
  const root = await mkdtemp(path.join(tmpdir(), "apc-work-item-status-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const paths = getControlPaths(root);
  const workItemStore = new WorkItemStore(paths);
  const registryStore = new ExecutionRegistryStore(paths);
  await registryStore.create({
    schemaVersion: "0.1", authority: "controller", maxConcurrentExecutions: 1, executions: [],
  }, { actor: "controller" });
  return { paths, workItemStore, registryStore };
}

test("set-status persists delivery and assurance independently", async (t) => {
  const { paths, workItemStore } = await fixture(t);
  await workItemStore.create(item("WI-STATUS-001"));
  const options = { paths, workItemStore, io: { log() {} }, returnOnly: true };

  const inProgress = await runWorkItemCommand([
    "set-status", "WI-STATUS-001", "--delivery-status", "in_progress",
  ], options);
  assert.equal(inProgress.deliveryStatus, "in_progress");
  assert.equal(inProgress.assuranceLevel, "unverified");

  const tested = await runWorkItemCommand([
    "set-status", "WI-STATUS-001", "--assurance-level", "unit_tested",
  ], options);
  assert.equal(tested.deliveryStatus, "in_progress");
  assert.equal(tested.assuranceLevel, "unit_tested");
  assert.deepEqual((await workItemStore.read("WI-STATUS-001")).data, tested);

  await assert.rejects(
    runWorkItemCommand(["set-status", "WI-STATUS-001", "--assurance-level", "static_checked"], options),
    /cannot downgrade/,
  );
  await assert.rejects(runWorkItemCommand(["set-status", "WI-STATUS-001"], options), /requires/);
});

test("an accepted Execution leaves Work Item status unchanged", async (t) => {
  const { paths, workItemStore, registryStore } = await fixture(t);
  await workItemStore.create(item("WI-ACCEPT-001", { deliveryStatus: "in_progress" }));
  const evidence = {
    machineFacts: {
      commit: "abcdef2", commitExists: true, actualChangedFiles: ["src/feature/index.mjs"],
      boundaryViolations: [], forbiddenPathViolations: [], baseCommitMatched: true,
      worktreeExists: true, worktreeClean: true, tests: [],
    },
    executorReport: { summary: "done", claimedChangedFiles: [], risks: [], unresolvedIssues: [], rollback: "revert" },
  };
  const options = {
    paths, workItemStore, registryStore, io: { log() {} }, returnOnly: true,
    now: () => new Date("2026-08-06T12:00:00.000Z"),
    collector: async () => evidence,
    inspector: async () => ({ acceptable: true, verification: ["accepted evidence"] }),
  };
  await runExecutionCommand([
    "register", "--execution-id", "EXE-ACCEPT-001", "--work-item", "WI-ACCEPT-001",
    "--mode", "write", "--runtime", "codex", "--agent-id", "agent-1",
    "--branch", "codex/accept", "--worktree", "C:/worktrees/accept", "--base-commit", "abcdef1",
  ], options);
  await runExecutionCommand(["start", "EXE-ACCEPT-001"], options);
  await runExecutionCommand(["collect", "EXE-ACCEPT-001"], options);
  await runExecutionCommand(["decide", "EXE-ACCEPT-001", "--accept"], options);

  const persisted = await workItemStore.read("WI-ACCEPT-001");
  assert.equal(persisted.data.deliveryStatus, "in_progress");
  assert.equal(persisted.data.assuranceLevel, "unverified");
});
