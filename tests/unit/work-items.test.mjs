import assert from "node:assert/strict";
import test from "node:test";
import {
  findDependencyCycles,
  getReadyWorkItems,
  pathsOverlap,
  validateWorkItem,
} from "../../src/core/work-items.mjs";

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

test("validates dependencies and rejects duplicate IDs", async () => {
  const dependency = item("WI-BASE-001", { deliveryStatus: "integrated" });
  await assert.doesNotReject(validateWorkItem(item("WI-NEXT-001", { dependencies: [dependency.id] }), [dependency]));
  await assert.rejects(validateWorkItem(item("WI-BASE-001"), [dependency]), /Duplicate Work Item ID/);
  await assert.rejects(validateWorkItem(item("WI-NEXT-001", { dependencies: ["WI-MISSING-001"] }), [dependency]), /Unknown dependency/);
});

test("detects dependency cycles", async () => {
  const first = item("WI-CYCLE-001", { dependencies: ["WI-CYCLE-002"] });
  const second = item("WI-CYCLE-002", { dependencies: ["WI-CYCLE-001"] });
  assert.deepEqual(findDependencyCycles([first, second]), [["WI-CYCLE-001", "WI-CYCLE-002", "WI-CYCLE-001"]]);
  await assert.rejects(
    validateWorkItem(second, [first], { allowExistingId: false }),
    /Circular Work Item dependency/,
  );
});

test("rejects whole-repository context and unsafe repository paths", async () => {
  await assert.rejects(validateWorkItem(item("WI-CONTEXT-001", { contextRefs: ["**/*"] })), /entire repository/);
  await assert.rejects(validateWorkItem(item("WI-PATH-001", { allowedPaths: ["../outside/**"] })), /validation failed|unsafe repository path/);
});

test("recognizes overlapping and distinct path ownership", () => {
  assert.equal(pathsOverlap("src/auth/**", "src/auth/callback.mjs"), true);
  assert.equal(pathsOverlap("src/auth/**", "src/billing/**"), false);
  assert.equal(pathsOverlap("src/*/index.mjs", "src/*/test.mjs"), false);
  assert.equal(pathsOverlap("src/**/index.mjs", "src/auth/index.mjs"), true);
  assert.equal(pathsOverlap("README.md", "README.md"), true);
  assert.equal(pathsOverlap("README.md", "LICENSE"), false);
});

test("ready items require completed dependencies and avoid active write conflicts", () => {
  const base = item("WI-BASE-001", { deliveryStatus: "integrated" });
  const active = item("WI-ACTIVE-001", { allowedPaths: ["src/auth/**"], deliveryStatus: "in_progress" });
  const conflicting = item("WI-CONFLICT-001", { dependencies: [base.id], allowedPaths: ["src/auth/callback.mjs"] });
  const parallel = item("WI-PARALLEL-001", { dependencies: [base.id], allowedPaths: ["src/billing/**"] });
  const blocked = item("WI-BLOCKED-001", { dependencies: ["WI-PENDING-001"] });
  const pending = item("WI-PENDING-001", { deliveryStatus: "implemented" });
  const registry = {
    executions: [{ executionId: "EXE-ACTIVE-001", workItemId: active.id, mode: "write", status: "running" }],
  };

  assert.deepEqual(
    getReadyWorkItems([base, active, conflicting, parallel, blocked, pending], registry).map(({ id }) => id),
    [parallel.id],
  );
});

test("read-only and terminal executions do not reserve write paths", () => {
  const active = item("WI-ACTIVE-001", { allowedPaths: ["src/shared/**"], deliveryStatus: "in_progress" });
  const candidate = item("WI-CANDIDATE-001", { allowedPaths: ["src/shared/**"] });
  const registry = {
    executions: [
      { executionId: "EXE-READ-001", workItemId: active.id, mode: "read-only", status: "running" },
      { executionId: "EXE-CLOSED-001", workItemId: active.id, mode: "write", status: "closed" },
    ],
  };
  assert.deepEqual(getReadyWorkItems([active, candidate], registry).map(({ id }) => id), [candidate.id]);
});
