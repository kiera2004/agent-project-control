import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { getControlPaths } from "../../src/storage/control-paths.mjs";
import { ExecutionRegistryStore } from "../../src/storage/execution-registry-store.mjs";
import { archiveExecutions, readExecutionHistoryIndex } from "../../src/storage/execution-archive.mjs";

function execution(id, status = "closed") {
  return { schemaVersion: "0.1", executionId: id, workItemId: "WI-DEMO-001", executorType: "coding_agent", runtime: "codex", agentId: "agent", mode: "read-only", status, branch: null, worktree: null, baseCommit: "abcdef1", startedAt: null, finishedAt: "2026-08-14T10:00:00Z", transitions: status === "closed" ? [{ from: "registered", to: "running", at: "2026-08-14T09:00:00Z", actor: "controller" }, { from: "running", to: "failed", at: "2026-08-14T09:30:00Z", actor: "controller" }, { from: "failed", to: "closed", at: "2026-08-14T10:00:00Z", actor: "controller" }] : [], evidence: null, controllerDecision: null };
}

async function fixture(t) {
  const root = await mkdtemp(path.join(tmpdir(), "apc-archive-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const paths = getControlPaths(root, ".agent-control");
  await mkdir(paths.workItems, { recursive: true });
  await writeFile(paths.executionRegistry, JSON.stringify({ schemaVersion: "0.1", authority: "controller", maxConcurrentExecutions: 2, executions: [execution("EXE-1"), { ...execution("EXE-2"), status: "registered", transitions: [], finishedAt: null }] }), "utf8");
  return { root, paths, store: new ExecutionRegistryStore(paths) };
}

test("archive dry-run leaves Registry unchanged", async (t) => {
  const { paths, store } = await fixture(t);
  const before = await store.read();
  const result = await archiveExecutions(store, paths, { actor: "controller" });
  assert.equal(result.applied, false);
  assert.equal(result.candidates.length, 1);
  assert.deepEqual((await store.read()).executions, before.executions);
});

test("archive apply moves terminal records to immutable history and keeps active records", async (t) => {
  const { paths, store } = await fixture(t);
  const result = await archiveExecutions(store, paths, { actor: "controller", apply: true });
  assert.equal(result.applied, true);
  assert.deepEqual((await store.read()).executions.map((item) => item.executionId), ["EXE-2"]);
  const index = await readExecutionHistoryIndex(paths);
  assert.equal(index.entries[0].executionId, "EXE-1");
  const archived = JSON.parse(await readFile(path.join(paths.repositoryRoot, index.entries[0].archivePath), "utf8"));
  assert.equal(archived.execution.executionId, "EXE-1");
  await assert.rejects(archiveExecutions(store, paths, { actor: "coding_agent", apply: true }), /Only the Controller/);
});
