import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { runExecutionCommand } from "../../src/cli/execution-command.mjs";
import { inspectEvidence } from "../../src/core/evidence.mjs";
import { getControlPaths } from "../../src/storage/control-paths.mjs";
import { ExecutionRegistryStore } from "../../src/storage/execution-registry-store.mjs";
import { WorkItemStore } from "../../src/storage/work-item-store.mjs";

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
