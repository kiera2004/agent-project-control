import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";
import { getControlPaths } from "../../src/storage/control-paths.mjs";
import { WorkItemStore } from "../../src/storage/work-item-store.mjs";
import { archiveWorkItems, listArchivedWorkItems, readArchivedWorkItem } from "../../src/storage/work-item-archive.mjs";

const item = (id, status) => ({ schemaVersion: "0.1", id, title: id, deliveryStatus: status, assuranceLevel: "unit_tested", workstreamId: "core", locked: false, objective: "test", nonGoals: [], dependencies: [], contextRefs: ["src/index.mjs"], allowedPaths: ["src/**"], forbiddenPaths: [], acceptanceCriteria: ["works"], requiredTests: ["npm test"], rollback: { strategy: "revert_commit" } });

async function setup() {
  const root = await mkdtemp(path.join(tmpdir(), "apc-work-item-archive-"));
  const paths = getControlPaths(root);
  await mkdir(paths.workItems, { recursive: true });
  const store = new WorkItemStore(paths);
  await store.create(item("WI-CLOSED-001", "closed"));
  await store.create(item("WI-ACTIVE-001", "in_progress"));
  return { root, paths, store };
}

test("Work Item archive dry-run is read-only", async () => {
  const { paths, store } = await setup();
  const result = await archiveWorkItems(store, paths, { actor: "controller" });
  assert.equal(result.applied, false);
  assert.deepEqual(result.candidates.map((entry) => entry.workItemId), ["WI-CLOSED-001"]);
  assert.equal((await store.list()).length, 2);
});

test("Work Item archive apply preserves active items and exposes history", async () => {
  const { paths, store } = await setup();
  const result = await archiveWorkItems(store, paths, { actor: "controller", apply: true });
  assert.equal(result.archived.length, 1);
  assert.deepEqual((await store.list()).map(({ data }) => data.id), ["WI-ACTIVE-001"]);
  const history = await listArchivedWorkItems(paths);
  assert.equal(history[0].workItemId, "WI-CLOSED-001");
  const archived = await readArchivedWorkItem(paths, "WI-CLOSED-001");
  assert.equal(archived.data.deliveryStatus, "closed");
  await stat(path.join(paths.workItems, "WI-CLOSED-001.md.bak"));
  assert.match(await readFile(paths.workItemHistoryIndex, "utf8"), /WI-CLOSED-001/u);
});

test("only Controller may apply archive", async () => {
  const { paths, store } = await setup();
  await assert.rejects(archiveWorkItems(store, paths, { actor: "coding_agent", apply: true }), /Only the Controller/u);
});
