import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { getControlPaths } from "../../src/storage/control-paths.mjs";
import { assertExecutionRegistry, ExecutionRegistryStore } from "../../src/storage/execution-registry-store.mjs";
import { WorkItemStore } from "../../src/storage/work-item-store.mjs";

async function fixture(t) {
  const root = await mkdtemp(path.join(tmpdir(), "apc-storage-integration-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const paths = getControlPaths(root, ".governance");
  await mkdir(paths.workItems, { recursive: true });
  await writeFile(paths.executionRegistry, `${JSON.stringify(emptyRegistry())}\n`, "utf8");
  return { root, paths };
}

function emptyRegistry() {
  return { schemaVersion: "0.1", authority: "controller", maxConcurrentExecutions: 3, executions: [] };
}

function execution(index) {
  return {
    schemaVersion: "0.1", executionId: `EXE-TEST-${index}`, workItemId: "WI-DEMO-001", executorType: "coding_agent",
    runtime: "codex", agentId: `agent-${index}`, mode: "write", status: "registered", branch: `codex/test-${index}`,
    worktree: `C:/worktrees/test-${index}`, baseCommit: "abcdef1", startedAt: null, finishedAt: null,
    transitions: [], evidence: null, controllerDecision: null,
  };
}

test("concurrent Controller updates preserve every Registry execution", async (t) => {
  const { paths } = await fixture(t);
  const store = new ExecutionRegistryStore(paths, { lockOptions: { timeoutMs: 5_000, pollMs: 2 } });
  await Promise.all(Array.from({ length: 8 }, (_, index) => store.update((registry) => {
    registry.executions.push(execution(index));
    return registry;
  }, { actor: "controller" })));
  const registry = await store.read();
  assert.equal(registry.executions.length, 8);
  assert.equal(new Set(registry.executions.map(({ executionId }) => executionId)).size, 8);
  assert.equal(JSON.parse(await readFile(`${paths.executionRegistry}.bak`, "utf8")).executions.length, 7);
});

test("Registry rejects non-Controller writes and invalid documents", async (t) => {
  const { paths } = await fixture(t);
  const store = new ExecutionRegistryStore(paths);
  await assert.rejects(store.write(emptyRegistry(), { actor: "coding_agent" }), /Only the Controller/);
  await assert.rejects(store.write({ ...emptyRegistry(), executions: [{ bad: true }] }, { actor: "controller" }), /Invalid Execution/);
  assert.deepEqual(JSON.parse(await readFile(paths.executionRegistry, "utf8")), emptyRegistry());
});

test("Registry validates canonical authority, concurrency, and exact fields", async () => {
  await assert.doesNotReject(assertExecutionRegistry(emptyRegistry()));
  await assert.rejects(assertExecutionRegistry({ ...emptyRegistry(), authority: "coding_agent" }), /authority/);
  await assert.rejects(assertExecutionRegistry({ ...emptyRegistry(), maxConcurrentExecutions: 0 }), /maxConcurrentExecutions/);
  await assert.rejects(assertExecutionRegistry({ ...emptyRegistry(), maxConcurrentExecutions: 1.5 }), /maxConcurrentExecutions/);
  await assert.rejects(assertExecutionRegistry({ ...emptyRegistry(), unknown: true }), /unknown fields/);
});

test("Registry create and write do not overwrite unknown content", async (t) => {
  const { paths } = await fixture(t);
  const store = new ExecutionRegistryStore(paths);
  await assert.rejects(store.create(emptyRegistry(), { actor: "controller" }), /Refusing to overwrite/);
  await writeFile(paths.executionRegistry, "user content", "utf8");
  await assert.rejects(store.write(emptyRegistry(), { actor: "controller" }));
  assert.equal(await readFile(paths.executionRegistry, "utf8"), "user content");
});

test("Work Item Store creates, validates, reads, and updates known files", async (t) => {
  const { paths } = await fixture(t);
  const store = new WorkItemStore(paths);
  const item = {
    schemaVersion: "0.1", id: "WI-DEMO-001", title: "Demo", deliveryStatus: "ready", assuranceLevel: "unverified",
    workstreamId: "core", locked: false, objective: "Test storage", nonGoals: [], dependencies: [], contextRefs: [],
    allowedPaths: ["src/**"], forbiddenPaths: [], acceptanceCriteria: ["Stored"], requiredTests: [], rollback: { strategy: "revert_commit" },
  };
  await store.create(item, "# Demo");
  const created = await store.read(item.id);
  assert.equal(created.data.title, "Demo");
  await store.update({ ...item, title: "Updated" }, "# Updated");
  assert.equal((await store.read(item.id)).data.title, "Updated");
  assert.equal((await store.list()).length, 1);
});
