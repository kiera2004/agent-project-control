import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import YAML from "yaml";
import { runWorkItemCommand } from "../../src/cli/work-item-command.mjs";
import { getControlPaths } from "../../src/storage/control-paths.mjs";
import { WorkItemStore } from "../../src/storage/work-item-store.mjs";

function item(id, overrides = {}) {
  return {
    schemaVersion: "0.1",
    id,
    title: id,
    deliveryStatus: "ready",
    assuranceLevel: "unverified",
    workstreamId: "test",
    locked: false,
    objective: `Deliver ${id}`,
    nonGoals: [],
    dependencies: [],
    contextRefs: [`src/${id.toLowerCase()}.mjs`],
    allowedPaths: [`src/${id.toLowerCase()}/**`],
    forbiddenPaths: [],
    acceptanceCriteria: ["It works"],
    requiredTests: ["npm test"],
    rollback: { strategy: "revert_commit" },
    ...overrides,
  };
}

async function fixture(t) {
  const root = await mkdtemp(path.join(tmpdir(), "apc-work-items-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const paths = getControlPaths(root);
  await mkdir(paths.workItems, { recursive: true });
  return { root, paths, store: new WorkItemStore(paths) };
}

test("create, validate, list, and show use the canonical Work Item store", async (t) => {
  const { root, paths, store } = await fixture(t);
  const draft = item("WI-CREATE-001");
  const draftPath = "draft.yaml";
  await writeFile(path.join(root, draftPath), YAML.stringify(draft), "utf8");
  const options = { paths, workItemStore: store, io: { log() {} }, returnOnly: true };

  assert.equal((await runWorkItemCommand(["create", "--from", draftPath], options)).id, draft.id);
  assert.equal((await runWorkItemCommand(["validate", draft.id], options)).id, draft.id);
  assert.equal((await runWorkItemCommand(["show", draft.id], options)).id, draft.id);
  assert.deepEqual((await runWorkItemCommand(["list"], options)).map(({ id }) => id), [draft.id]);
  await assert.rejects(runWorkItemCommand(["create", "--from", draftPath], options), /Duplicate Work Item ID|already exists/);
  assert.match(await readFile(path.join(paths.workItems, `${draft.id}.md`), "utf8"), /schemaVersion: "0.1"/);
});

test("Work Item Store reads its generated 0.2 schema and upgrades legacy 0.1 in memory", async (t) => {
  const { paths, store } = await fixture(t);
  const modern = item("WI-SCHEMA-002", {
    schemaVersion: "0.2",
    governanceProfile: "minimal",
    governanceEvents: [],
  });
  await store.create(modern);
  const modernRead = await store.read(modern.id);
  assert.equal(modernRead.data.schemaVersion, "0.2");
  assert.equal(modernRead.data.governanceProfile, "minimal");
  assert.deepEqual(modernRead.data.governanceEvents, []);

  const legacy = item("WI-SCHEMA-001");
  await writeFile(path.join(paths.workItems, `${legacy.id}.md`), `---\n${YAML.stringify(legacy).trimEnd()}\n---\n`, "utf8");
  const legacyRead = await store.read(legacy.id);
  assert.equal(legacyRead.data.schemaVersion, "0.2");
  assert.equal(legacyRead.data.governanceProfile, undefined);
  assert.match(await readFile(path.join(paths.workItems, `${legacy.id}.md`), "utf8"), /schemaVersion: "0.1"/);
});

test("create rejects draft paths that escape the repository", async (t) => {
  const { root, paths, store } = await fixture(t);
  const outside = await mkdtemp(path.join(tmpdir(), "apc-outside-draft-"));
  t.after(() => rm(outside, { recursive: true, force: true }));
  await writeFile(path.join(outside, "draft.yaml"), YAML.stringify(item("WI-ESCAPE-001")), "utf8");
  const options = { paths, workItemStore: store, io: { log() {} }, returnOnly: true };

  await assert.rejects(
    runWorkItemCommand(["create", "--from", path.join(outside, "draft.yaml").replaceAll("\\", "/")], options),
    /Absolute repository path is not allowed/,
  );
  await assert.rejects(
    runWorkItemCommand(["create", "--from", "../draft.yaml"], options),
    /unsafe segment/,
  );
  await assert.rejects(
    runWorkItemCommand(["create", "--from", "draft\\item.yaml"], options),
    /forward slashes/,
  );

  const linkedDirectory = path.join(root, "linked-drafts");
  await symlink(outside, linkedDirectory, "junction");
  await assert.rejects(
    runWorkItemCommand(["create", "--from", "linked-drafts/draft.yaml"], options),
    /symbolic link/,
  );
});

test("ready reads canonical Registry and filters an overlapping active write", async (t) => {
  const { paths, store } = await fixture(t);
  const active = item("WI-ACTIVE-001", { deliveryStatus: "in_progress", allowedPaths: ["src/auth/**"] });
  const conflict = item("WI-CONFLICT-001", { allowedPaths: ["src/auth/callback.mjs"] });
  const parallel = item("WI-PARALLEL-001", { allowedPaths: ["src/billing/**"] });
  for (const workItem of [active, conflict, parallel]) await store.create(workItem);
  const executionRegistryStore = {
    async read() {
      return {
        executions: [{ executionId: "EXE-ACTIVE-001", workItemId: active.id, mode: "write", status: "running" }],
      };
    },
  };

  const ready = await runWorkItemCommand(["ready"], {
    paths,
    workItemStore: store,
    executionRegistryStore,
    io: { log() {} },
    returnOnly: true,
  });
  assert.deepEqual(ready.map(({ id }) => id), [parallel.id]);
});
