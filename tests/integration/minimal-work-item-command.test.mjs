import assert from "node:assert/strict";
import test from "node:test";

import { runWorkItemCommand } from "../../src/cli/work-item-command.mjs";
import { assertSchema } from "../../src/schema/validator.mjs";

const NOW = () => new Date("2026-08-07T10:00:00.000Z");

function workItem(id = "WI-MINIMAL-001", overrides = {}) {
  return {
    schemaVersion: "0.2",
    id,
    title: id,
    deliveryStatus: "ready",
    assuranceLevel: "unverified",
    workstreamId: "test",
    locked: false,
    objective: "Exercise the Minimal command flow",
    nonGoals: [],
    dependencies: [],
    contextRefs: ["src/feature.mjs"],
    allowedPaths: ["src/**"],
    forbiddenPaths: ["src/private/**"],
    acceptanceCriteria: [],
    requiredTests: [],
    rollback: { strategy: "revert_commit" },
    governanceProfile: "minimal",
    governanceEvents: [],
    ...overrides,
  };
}

function harness(items, { executions = [], config } = {}) {
  const records = new Map(items.map((data) => [data.id, { data: structuredClone(data), body: "" }]));
  let facts = {
    root: "C:/repo",
    branch: "main",
    head: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    detached: false,
    clean: true,
    dirty: false,
  };
  let changedFiles = [];
  let registryReads = 0;
  const workItemStore = {
    async list() { return [...records.values()].map((record) => structuredClone(record)); },
    async read(id) {
      const record = records.get(id);
      if (!record) throw new Error(`Unknown Work Item: ${id}`);
      return structuredClone(record);
    },
    async update(data, body) {
      await assertSchema("workItem", data);
      const record = { data: structuredClone(data), body };
      records.set(data.id, record);
      return structuredClone(record);
    },
  };
  const executionRegistryStore = {
    async read() {
      registryReads += 1;
      return {
        schemaVersion: "0.1",
        authority: "controller",
        maxConcurrentExecutions: 3,
        executions: structuredClone(executions),
      };
    },
  };
  const options = {
    returnOnly: true,
    workItemStore,
    executionRegistryStore,
    config: config ?? { governance: { default: "minimal", minimum: "minimal" } },
    paths: {
      repositoryRoot: "C:/repo",
      controlDir: ".agent-control",
      config: "C:/repo/.agent-control/config.yaml",
    },
    getRepositoryFacts: async () => structuredClone(facts),
    getChangedFiles: async () => [...changedFiles],
    now: NOW,
  };
  return {
    options,
    record(id) { return structuredClone(records.get(id)); },
    registryReads() { return registryReads; },
    setFacts(next) { facts = { ...facts, ...next }; },
    setChangedFiles(next) { changedFiles = [...next]; },
  };
}

test("Minimal begin and finish append facts without creating an Execution", async () => {
  const item = workItem();
  const context = harness([item]);
  const begun = await runWorkItemCommand(["begin", item.id], context.options);
  assert.equal(begun.status, "started");
  assert.equal(begun.executionCreated, false);
  assert.equal(begun.workItem.deliveryStatus, "in_progress");
  assert.equal(begun.workItem.assuranceLevel, "unverified");
  assert.equal(begun.event.baseline.clean, true);
  const firstEvent = structuredClone(begun.event);

  context.setFacts({ dirty: true, clean: false });
  context.setChangedFiles([
    ".agent-control/work-items/WI-MINIMAL-001.md",
    "src/feature.mjs",
  ]);
  const finished = await runWorkItemCommand(["finish", item.id], context.options);
  assert.equal(finished.status, "finished");
  assert.equal(finished.executionCreated, false);
  assert.deepEqual(finished.actualChangedFiles, ["src/feature.mjs"]);
  assert.equal(finished.workItem.deliveryStatus, "implemented");
  assert.equal(finished.workItem.assuranceLevel, "unverified");
  assert.equal(finished.workItem.governanceEvents.length, 2);
  assert.deepEqual(finished.workItem.governanceEvents[0], firstEvent);
  assert.equal(context.registryReads(), 2);
});

test("Standard resolution refuses begin with explicit Execution guidance", async () => {
  const item = workItem("WI-STANDARD-001", { governanceProfile: "standard" });
  const context = harness([item]);
  const result = await runWorkItemCommand(["begin", item.id], context.options);
  assert.equal(result.status, "upgrade_required");
  assert.equal(result.resolvedProfile, "standard");
  assert.match(result.recommendation, /Execution flow.*register.*start.*collect.*inspect.*decide.*close/u);
  assert.equal(result.executionCreated, false);
  assert.equal(result.workItem.deliveryStatus, "ready");
  assert.equal(result.workItem.governanceEvents.at(-1).outcome, "upgrade_required");

  const clampedItem = workItem("WI-MINIMUM-001");
  delete clampedItem.governanceProfile;
  const clampedContext = harness([clampedItem], {
    config: { governance: { default: "minimal", minimum: "standard" } },
  });
  const clamped = await runWorkItemCommand(["begin", clampedItem.id], clampedContext.options);
  assert.equal(clamped.status, "upgrade_required");
  assert.equal(clamped.event.policy.projectDefault, "minimal");
  assert.equal(clamped.event.policy.projectMinimum, "standard");
  assert.equal(clamped.event.policy.clampedToMinimum, true);
});

test("Minimal begin records upgrade and stop triggers without status advancement", async () => {
  const active = workItem("WI-ACTIVE-001");
  const other = workItem("WI-OTHER-001", { allowedPaths: ["src/**"] });
  const activeContext = harness([active, other], {
    executions: [{
      executionId: "EXE-ACTIVE-001",
      workItemId: "WI-OTHER-001",
      mode: "write",
      status: "running",
    }],
  });
  const upgraded = await runWorkItemCommand(["begin", active.id], activeContext.options);
  assert.equal(upgraded.status, "upgrade_required");
  assert.ok(upgraded.reasons.includes("active_writer"));
  assert.ok(upgraded.reasons.includes("path_conflict"));
  assert.equal(upgraded.workItem.deliveryStatus, "ready");

  const dependency = workItem("WI-DEPENDENCY-001", { dependencies: [other.id] });
  const dependencyContext = harness([dependency, other]);
  const dependencyResult = await runWorkItemCommand(["begin", dependency.id], dependencyContext.options);
  assert.equal(dependencyResult.status, "upgrade_required");
  assert.ok(dependencyResult.reasons.includes("dependencies_require_coordination"));

  const risky = workItem("WI-RISKY-001", { allowedPaths: ["auth/**"] });
  const riskyContext = harness([risky]);
  const riskyResult = await runWorkItemCommand(["begin", risky.id], riskyContext.options);
  assert.equal(riskyResult.status, "upgrade_required");
  assert.ok(riskyResult.reasons.includes("high_risk_path"));

  const dirty = workItem("WI-DIRTY-001");
  const dirtyContext = harness([dirty]);
  dirtyContext.setFacts({ dirty: true, clean: false });
  const stopped = await runWorkItemCommand(["begin", dirty.id], dirtyContext.options);
  assert.equal(stopped.status, "stop_required");
  assert.ok(stopped.reasons.includes("unattributable_dirty_baseline"));
  assert.equal(stopped.workItem.deliveryStatus, "ready");

  const detached = workItem("WI-DETACHED-001");
  const detachedContext = harness([detached]);
  detachedContext.setFacts({ branch: null, detached: true });
  const detachedResult = await runWorkItemCommand(["begin", detached.id], detachedContext.options);
  assert.equal(detachedResult.status, "stop_required");
  assert.ok(detachedResult.reasons.includes("detached_head"));
});

test("Minimal finish stops on branch and boundary changes while preserving its start event", async () => {
  const branchItem = workItem("WI-BRANCH-001");
  const branchContext = harness([branchItem]);
  const branchBegin = await runWorkItemCommand(["begin", branchItem.id], branchContext.options);
  branchContext.setFacts({ branch: "other", dirty: true, clean: false });
  branchContext.setChangedFiles(["src/feature.mjs"]);
  const branchFinish = await runWorkItemCommand(["finish", branchItem.id], branchContext.options);
  assert.equal(branchFinish.status, "stop_required");
  assert.ok(branchFinish.reasons.includes("branch_changed"));
  assert.equal(branchFinish.workItem.deliveryStatus, "in_progress");
  assert.deepEqual(branchFinish.workItem.governanceEvents[0], branchBegin.event);

  const boundaryItem = workItem("WI-BOUNDARY-001");
  const boundaryContext = harness([boundaryItem]);
  await runWorkItemCommand(["begin", boundaryItem.id], boundaryContext.options);
  boundaryContext.setFacts({ dirty: true, clean: false });
  boundaryContext.setChangedFiles(["docs/outside.md", "src/private/secret.mjs"]);
  const boundaryFinish = await runWorkItemCommand(["finish", boundaryItem.id], boundaryContext.options);
  assert.equal(boundaryFinish.status, "stop_required");
  assert.ok(boundaryFinish.reasons.includes("boundary_violation"));
  assert.ok(boundaryFinish.reasons.includes("forbidden_path_violation"));
  assert.equal(boundaryFinish.workItem.assuranceLevel, "unverified");
});

test("schema 0.1 Work Items cannot persist Minimal events", async () => {
  const item = workItem("WI-LEGACY-001", {
    schemaVersion: "0.1",
    governanceProfile: undefined,
    governanceEvents: undefined,
  });
  delete item.governanceProfile;
  delete item.governanceEvents;
  const context = harness([item], {
    config: { governance: { default: "minimal", minimum: "minimal" } },
  });
  await assert.rejects(
    runWorkItemCommand(["begin", item.id], context.options),
    /schemaVersion 0\.2/u,
  );
  assert.equal(context.record(item.id).data.deliveryStatus, "ready");
});
