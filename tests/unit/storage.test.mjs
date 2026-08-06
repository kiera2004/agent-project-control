import assert from "node:assert/strict";
import { mkdir, readFile, stat, symlink, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { atomicWriteJson } from "../../src/storage/atomic-write.mjs";
import { getControlPaths, repositoryRelativePath, resolveRepositoryPath, toInternalPath } from "../../src/storage/control-paths.mjs";
import { acquireFileLock } from "../../src/storage/file-lock.mjs";
import { migrateDocument } from "../../src/storage/migrations.mjs";
import { WorkItemStore } from "../../src/storage/work-item-store.mjs";

async function temporaryDirectory(t) {
  const directory = await import("node:fs/promises").then(({ mkdtemp }) => mkdtemp(path.join(tmpdir(), "apc-storage-")));
  t.after(() => import("node:fs/promises").then(({ rm }) => rm(directory, { recursive: true, force: true })));
  return directory;
}

const validWorkItem = {
  schemaVersion: "0.1", id: "WI-DEMO-001", title: "Demo", deliveryStatus: "ready", assuranceLevel: "unverified",
  workstreamId: "core", locked: false, objective: "Test storage", nonGoals: [], dependencies: [],
  contextRefs: ["src/demo.mjs"], allowedPaths: ["src/**"], forbiddenPaths: ["secrets/**"],
  acceptanceCriteria: ["Stored"], requiredTests: ["npm test"], rollback: { strategy: "revert_commit" },
};

test("control paths normalize separators and reject repository escape", async (t) => {
  const root = await temporaryDirectory(t);
  assert.equal(toInternalPath("src\\core\\file.mjs"), "src/core/file.mjs");
  const resolved = resolveRepositoryPath(root, "custom\\control");
  assert.equal(repositoryRelativePath(root, resolved), "custom/control");
  assert.throws(() => resolveRepositoryPath(root, "../outside"), /unsafe segment|escapes/);
  assert.throws(() => resolveRepositoryPath(root, "C:/outside"), /Absolute/);
  assert.throws(() => resolveRepositoryPath(root, "/outside"), /Absolute/);
  const outside = await temporaryDirectory(t);
  await symlink(outside, path.join(root, "linked-control"), "junction");
  assert.throws(() => resolveRepositoryPath(root, "linked-control/registry.json"), /symbolic link/);
});

test("file lock times out and stale lock can be recovered", async (t) => {
  const root = await temporaryDirectory(t);
  const lockPath = path.join(root, "registry.lock");
  const first = await acquireFileLock(lockPath);
  await assert.rejects(acquireFileLock(lockPath, { timeoutMs: 15, pollMs: 2, staleMs: 60_000 }), /Timed out/);
  await first.release();
  await writeFile(lockPath, "stale", "utf8");
  const old = new Date(Date.now() - 60_000);
  await utimes(lockPath, old, old);
  const recovered = await acquireFileLock(lockPath, { timeoutMs: 50, staleMs: 10 });
  await recovered.release();
  await assert.rejects(stat(lockPath), { code: "ENOENT" });
});

test("failed atomic write preserves original and valid backup", async (t) => {
  const root = await temporaryDirectory(t);
  const target = path.join(root, "registry.json");
  await writeFile(target, '{"schemaVersion":"0.1","value":"original"}\n', "utf8");
  await assert.rejects(
    atomicWriteJson(target, { schemaVersion: "0.1", value: "replacement" }, {
      validate(value) { assert.equal(value.schemaVersion, "0.1"); },
      faultInjector(stage) { if (stage === "before-replace") throw new Error("injected failure"); },
    }),
    /injected failure/,
  );
  assert.equal(JSON.parse(await readFile(target, "utf8")).value, "original");
  assert.equal(JSON.parse(await readFile(`${target}.bak`, "utf8")).value, "original");
});

test("Work Item create does not overwrite an existing or unknown file", async (t) => {
  const root = await temporaryDirectory(t);
  const paths = getControlPaths(root);
  await mkdir(paths.workItems, { recursive: true });
  const target = path.join(paths.workItems, `${validWorkItem.id}.md`);
  await writeFile(target, "user content", "utf8");
  const store = new WorkItemStore(paths);
  await assert.rejects(store.create(validWorkItem), /Refusing to overwrite/);
  assert.equal(await readFile(target, "utf8"), "user content");
});

test("schema migration requires an explicit version hook", async () => {
  await assert.rejects(migrateDocument({ schemaVersion: "0.0" }), /No migration registered/);
  const migrated = await migrateDocument({ schemaVersion: "0.0", value: 1 }, {
    migrations: { "0.0": (document) => ({ ...document, schemaVersion: "0.1" }) },
  });
  assert.deepEqual(migrated, { schemaVersion: "0.1", value: 1 });
});
