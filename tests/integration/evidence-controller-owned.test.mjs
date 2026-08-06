import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { promisify } from "node:util";

import { runExecutionCommand } from "../../src/cli/execution-command.mjs";
import { initProject } from "../../src/cli/init-command.mjs";
import { inspectEvidence } from "../../src/core/evidence.mjs";
import {
  getControllerOwnedEvidencePaths,
  getControlPaths,
} from "../../src/storage/control-paths.mjs";
import { ExecutionRegistryStore } from "../../src/storage/execution-registry-store.mjs";
import { WorkItemStore } from "../../src/storage/work-item-store.mjs";

const execFileAsync = promisify(execFile);

async function git(cwd, args) {
  const result = await execFileAsync("git", args, { cwd, encoding: "utf8", shell: false, windowsHide: true });
  return result.stdout.trim();
}

function workItem() {
  return {
    schemaVersion: "0.1",
    id: "WI-READ-001",
    title: "Read repository facts",
    deliveryStatus: "ready",
    assuranceLevel: "unverified",
    workstreamId: "general",
    locked: false,
    objective: "Read without changing executor-owned files",
    nonGoals: [],
    dependencies: [],
    contextRefs: ["README.md"],
    allowedPaths: [],
    forbiddenPaths: [],
    acceptanceCriteria: [],
    requiredTests: [],
    rollback: { strategy: "revert_commit" },
  };
}

async function fixture(t) {
  const root = await mkdtemp(path.join(tmpdir(), "apc-readonly-control-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await git(root, ["init", "--initial-branch=main"]);
  await git(root, ["config", "user.name", "APC Test"]);
  await git(root, ["config", "user.email", "apc@example.invalid"]);
  await writeFile(path.join(root, "README.md"), "fixture\n", "utf8");
  await git(root, ["add", "README.md"]);
  await git(root, ["commit", "-m", "initial"]);
  await initProject({ cwd: root });
  const paths = getControlPaths(root);
  const registryStore = new ExecutionRegistryStore(paths);
  const workItemStore = new WorkItemStore(paths);
  await workItemStore.create(workItem());
  await git(root, ["add", "."]);
  await git(root, ["commit", "-m", "track control plane"]);
  const baseline = await git(root, ["rev-parse", "HEAD"]);
  const options = { paths, registryStore, workItemStore, returnOnly: true, io: { log() {} } };
  await runExecutionCommand([
    "register", "--execution-id", "EXE-READ-001", "--work-item", "WI-READ-001",
    "--mode", "read-only", "--runtime", "codex", "--base-commit", baseline,
  ], options);
  await runExecutionCommand(["start", "EXE-READ-001"], options);
  const record = await workItemStore.read("WI-READ-001");
  await workItemStore.update({ ...record.data, deliveryStatus: "in_progress" }, record.body);
  return { root, paths, registryStore, workItemStore, options, baseline };
}

test("default CLI collection separates only Controller persistence for a read-only execution", async (t) => {
  const state = await fixture(t);
  const owned = getControllerOwnedEvidencePaths(state.paths, "WI-READ-001");
  assert.deepEqual(owned, [
    ".agent-control/execution-registry.json",
    ".agent-control/execution-registry.json.bak",
    ".agent-control/execution-registry.json.lock",
    ".agent-control/work-items/WI-READ-001.md",
    ".agent-control/work-items/WI-READ-001.md.bak",
    ".agent-control/work-items/WI-READ-001.md.lock",
  ]);

  const collected = await runExecutionCommand(["collect", "EXE-READ-001"], state.options);
  assert.equal(collected.evidence.machineFacts.baseCommitMatched, true);
  assert.equal(collected.evidence.machineFacts.worktreeClean, true);
  assert.deepEqual(collected.evidence.machineFacts.actualChangedFiles, []);
  assert.deepEqual(inspectEvidence({
    execution: collected,
    workItem: workItem(),
    ...collected.evidence,
  }), { acceptable: true, verification: ["machine_evidence_passed"] });
});

test("other control-plane changes remain visible and block read-only acceptance", async (t) => {
  const state = await fixture(t);
  const roadmap = state.paths.roadmap;
  await writeFile(roadmap, `${await readFile(roadmap, "utf8")}# unexpected mutation\n`, "utf8");
  const collected = await runExecutionCommand(["collect", "EXE-READ-001"], state.options);
  assert.deepEqual(collected.evidence.machineFacts.actualChangedFiles, [".agent-control/roadmap.yaml"]);
  const inspection = inspectEvidence({ execution: collected, workItem: workItem(), ...collected.evidence });
  assert.equal(inspection.acceptable, false);
  assert.ok(inspection.verification.includes("boundary_violation"));
  assert.ok(inspection.verification.includes("readonly_changed_files"));
});

test("empty and real commits after the baseline remain base mismatches", async (t) => {
  await t.test("empty commit", async (t) => {
    const state = await fixture(t);
    await git(state.root, ["add", ".agent-control/execution-registry.json", ".agent-control/work-items/WI-READ-001.md"]);
    await git(state.root, ["commit", "-m", "persist controller state"]);
    await git(state.root, ["commit", "--allow-empty", "-m", "unexpected empty commit"]);
    const collected = await runExecutionCommand(["collect", "EXE-READ-001"], state.options);
    assert.equal(collected.evidence.machineFacts.baseCommitMatched, false);
    assert.ok(inspectEvidence({ execution: collected, workItem: workItem(), ...collected.evidence }).verification.includes("base_commit_mismatch"));
  });

  await t.test("real commit", async (t) => {
    const state = await fixture(t);
    await writeFile(path.join(state.root, "unexpected.txt"), "changed\n", "utf8");
    await git(state.root, ["add", "unexpected.txt"]);
    await git(state.root, ["commit", "-m", "unexpected real commit"]);
    const collected = await runExecutionCommand(["collect", "EXE-READ-001"], state.options);
    assert.equal(collected.evidence.machineFacts.baseCommitMatched, false);
    assert.ok(collected.evidence.machineFacts.actualChangedFiles.includes("unexpected.txt"));
  });
});

test("Controller-owned paths are not filtered from write evidence", async () => {
  const changed = [".agent-control/execution-registry.json"];
  const facts = {
    async getWorktreeFact() { return { exists: true, branch: "codex/write", clean: true }; },
    async getRepositoryFacts() { return { head: "head" }; },
    async commitExists() { return true; },
    async getBaseCommitRelationship() { return { baseCommitExists: true, matched: true, mergeBase: "base" }; },
    async getChangedFiles() { return changed; },
  };
  const { collectExecutionEvidence } = await import("../../src/core/evidence.mjs");
  const result = await collectExecutionEvidence({
    execution: { mode: "write", branch: "codex/write", worktree: "C:/worktree", baseCommit: "base", testRuns: [] },
    workItem: { allowedPaths: ["src/**"], forbiddenPaths: [], requiredTests: [] },
  }, {
    repositoryCwd: "C:/repository",
    facts,
    controllerOwnedPaths: changed,
    executorReport: { claimedChangedFiles: changed },
  });
  assert.deepEqual(result.machineFacts.actualChangedFiles, changed);
  assert.deepEqual(result.machineFacts.boundaryViolations, changed);
});

test("unsafe Controller-owned evidence paths are rejected", async (t) => {
  const state = await fixture(t);
  await assert.rejects(
    runExecutionCommand(["collect", "EXE-READ-001"], {
      ...state.options,
      collector: undefined,
      paths: { ...state.paths, controlDir: "../escape" },
    }),
    /unsafe|escapes/u,
  );
});
