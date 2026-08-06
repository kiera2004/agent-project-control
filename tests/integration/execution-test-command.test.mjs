import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";

import { runExecutionCommand } from "../../src/cli/execution-command.mjs";
import { inspectEvidence } from "../../src/core/evidence.mjs";
import { getControlPaths } from "../../src/storage/control-paths.mjs";
import { ExecutionRegistryStore } from "../../src/storage/execution-registry-store.mjs";
import { WorkItemStore } from "../../src/storage/work-item-store.mjs";

const execFileAsync = promisify(execFile);

async function git(cwd, args) {
  const { stdout } = await execFileAsync("git", args, { cwd, encoding: "utf8", shell: false, windowsHide: true });
  return stdout.trim();
}

function item() {
  return {
    schemaVersion: "0.1", id: "WI-TEST-001", title: "test", deliveryStatus: "ready",
    assuranceLevel: "unverified", workstreamId: "test", locked: false, objective: "test",
    nonGoals: [], dependencies: [], contextRefs: [], allowedPaths: ["src/**"], forbiddenPaths: [],
    acceptanceCriteria: [], requiredTests: ["node --test tests/registered.test.mjs"],
    rollback: { strategy: "revert_commit" },
  };
}

function evidence(execution) {
  return {
    machineFacts: {
      commit: "abcdef2", commitExists: true, actualChangedFiles: [], boundaryViolations: [],
      forbiddenPathViolations: [], baseCommitMatched: true, worktreeExists: true,
      worktreeClean: true, tests: [...execution.testRuns],
    },
    executorReport: { summary: "", claimedChangedFiles: [], risks: [], unresolvedIssues: [], rollback: "" },
  };
}

test("execution test requires a literal separator, runs without a shell, and persists evidence", async (t) => {
  const root = await mkdtemp(path.join(tmpdir(), "apc-test-command-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const paths = getControlPaths(root);
  const registryStore = new ExecutionRegistryStore(paths);
  const workItemStore = new WorkItemStore(paths);
  await registryStore.create({ schemaVersion: "0.1", authority: "controller", maxConcurrentExecutions: 1, executions: [] }, { actor: "controller" });
  await workItemStore.create(item());
  const invocations = [];
  const options = {
    paths, registryStore, workItemStore, returnOnly: true, io: { log() {} },
    now: (() => {
      const values = ["2026-08-06T10:00:00Z", "2026-08-06T10:00:01Z"];
      return () => new Date(values.shift() ?? "2026-08-06T10:00:02Z");
    })(),
    execFileImplementation(executable, args, execOptions, callback) {
      invocations.push({ executable, args, options: execOptions });
      callback(null);
    },
    collector: async ({ execution }) => evidence(execution),
    inspector: inspectEvidence,
  };
  await runExecutionCommand([
    "register", "--execution-id", "EXE-TEST-001", "--work-item", "WI-TEST-001", "--mode", "write",
    "--runtime", "codex", "--agent-id", "agent", "--branch", "codex/test", "--worktree", root,
    "--base-commit", "abcdef1",
  ], options);
  await runExecutionCommand(["start", "EXE-TEST-001"], options);
  await assert.rejects(runExecutionCommand(["test", "EXE-TEST-001", "node", "--test"], options), /literal|requires/u);
  await assert.rejects(runExecutionCommand(["test", "EXE-TEST-001", "--", "node", "--test", "tests/other.test.mjs"], options), /not exactly registered/u);
  await runExecutionCommand(["test", "EXE-TEST-001", "--", "node", "--test", "tests/registered.test.mjs"], options);
  assert.equal(invocations.length, 1);
  assert.equal(invocations[0].options.shell, false);
  assert.deepEqual(invocations[0].args, ["--test", "tests/registered.test.mjs"]);
  let stored = (await registryStore.read()).executions[0];
  assert.deepEqual(stored.testRuns[0].command, ["node", "--test", "tests/registered.test.mjs"]);
  assert.equal(stored.testRuns[0].exitCode, 0);
  assert.ok(stored.testRuns[0].startedAt);
  assert.ok(stored.testRuns[0].finishedAt);

  await runExecutionCommand(["collect", "EXE-TEST-001"], options);
  stored = (await registryStore.read()).executions[0];
  assert.deepEqual(stored.evidence.machineFacts.tests, stored.testRuns);
  assert.deepEqual(inspectEvidence({ execution: stored, workItem: item(), ...stored.evidence }), {
    acceptable: true,
    verification: ["machine_evidence_passed"],
  });
});

test("missing registered test evidence blocks acceptance", () => {
  const execution = { mode: "write" };
  const empty = evidence({ testRuns: [] });
  assert.deepEqual(inspectEvidence({ execution, workItem: item(), ...empty }).verification, ["missing_required_test"]);
});

test("collect persists structured executor report and normalizes claims against real Git facts", async (t) => {
  const root = await mkdtemp(path.join(tmpdir(), "apc-collect-report-"));
  const worktree = `${root}-worktree`;
  t.after(async () => {
    await rm(worktree, { recursive: true, force: true });
    await rm(root, { recursive: true, force: true });
  });
  await git(root, ["init"]);
  await git(root, ["config", "user.name", "APC Test"]);
  await git(root, ["config", "user.email", "apc@example.invalid"]);
  await Promise.all([
    mkdir(path.join(root, "src"), { recursive: true }),
    writeFile(path.join(root, "README.md"), "fixture\n", "utf8"),
  ]);
  await writeFile(path.join(root, "src", "feature.mjs"), "export const value = 1;\n", "utf8");
  await git(root, ["add", "."]);
  await git(root, ["commit", "-m", "base"]);
  const baseCommit = await git(root, ["rev-parse", "HEAD"]);
  await git(root, ["worktree", "add", "-b", "codex/report-test", worktree]);
  await writeFile(path.join(worktree, "src", "feature.mjs"), "export const value = 2;\n", "utf8");
  await git(worktree, ["add", "src/feature.mjs"]);
  await git(worktree, ["commit", "-m", "change"]);

  const paths = getControlPaths(root);
  const registryStore = new ExecutionRegistryStore(paths);
  const workItemStore = new WorkItemStore(paths);
  await registryStore.create({ schemaVersion: "0.1", authority: "controller", maxConcurrentExecutions: 1, executions: [] }, { actor: "controller" });
  await workItemStore.create({ ...item(), requiredTests: [] });
  const options = { paths, registryStore, workItemStore, returnOnly: true, io: { log() {} } };
  await runExecutionCommand([
    "register", "--execution-id", "EXE-REPORT-001", "--work-item", "WI-TEST-001", "--mode", "write",
    "--runtime", "codex", "--branch", "codex/report-test", "--worktree", worktree, "--base-commit", baseCommit,
  ], options);
  await runExecutionCommand(["start", "EXE-REPORT-001"], options);
  await runExecutionCommand([
    "collect", "EXE-REPORT-001", "--summary", "implemented", "--claimed-changed-file", "src\\feature.mjs",
    "--risk", "low", "--risk", "review", "--unresolved-issue", "none", "--rollback", "revert commit",
  ], options);
  const stored = (await registryStore.read()).executions[0];
  assert.deepEqual(stored.evidence.machineFacts.actualChangedFiles, ["src/feature.mjs"]);
  assert.deepEqual(stored.evidence.executorReport, {
    summary: "implemented", claimedChangedFiles: ["src/feature.mjs"], risks: ["low", "review"],
    unresolvedIssues: ["none"], rollback: "revert commit",
  });
  assert.deepEqual(inspectEvidence({ execution: stored, workItem: { ...item(), requiredTests: [] }, ...stored.evidence }), {
    acceptable: true,
    verification: ["machine_evidence_passed"],
  });
});

test("tests may be appended after collect, failures block inspection, and verification freezes evidence", async (t) => {
  const root = await mkdtemp(path.join(tmpdir(), "apc-post-collect-test-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const paths = getControlPaths(root);
  const registryStore = new ExecutionRegistryStore(paths);
  const workItemStore = new WorkItemStore(paths);
  await registryStore.create({ schemaVersion: "0.1", authority: "controller", maxConcurrentExecutions: 1, executions: [] }, { actor: "controller" });
  await workItemStore.create(item());
  const options = {
    paths, registryStore, workItemStore, returnOnly: true, io: { log() {} }, collector: async ({ execution }) => evidence(execution),
    execFileImplementation(executable, args, execOptions, callback) {
      const failure = new Error("failed");
      failure.code = 2;
      callback(failure);
    },
  };
  await runExecutionCommand([
    "register", "--execution-id", "EXE-POST-001", "--work-item", "WI-TEST-001", "--mode", "write",
    "--runtime", "codex", "--branch", "codex/post", "--worktree", root, "--base-commit", "abcdef1",
  ], options);
  await runExecutionCommand(["start", "EXE-POST-001"], options);
  await runExecutionCommand(["collect", "EXE-POST-001"], options);
  await runExecutionCommand(["test", "EXE-POST-001", "--", "node", "--test", "tests/registered.test.mjs"], options);
  let stored = (await registryStore.read()).executions[0];
  assert.equal(stored.evidence.machineFacts.tests[0].exitCode, 2);
  const inspected = await runExecutionCommand(["inspect", "EXE-POST-001"], { ...options, inspector: inspectEvidence });
  assert.deepEqual(inspected.inspection.verification, ["failed_test"]);
  stored = (await registryStore.read()).executions[0];
  assert.equal(stored.status, "verification_pending");
  await assert.rejects(
    runExecutionCommand(["test", "EXE-POST-001", "--", "node", "--test", "tests/registered.test.mjs"], options),
    /cannot record tests from verification_pending/u,
  );
});
