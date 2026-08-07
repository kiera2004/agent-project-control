import assert from "node:assert/strict";
import test from "node:test";
import {
  closeExecution,
  collectExecution,
  decideExecution,
  inspectExecution,
  registerExecution,
  retryExecution,
  startExecution,
} from "../../src/core/executions.mjs";
import { resolveGovernancePolicy } from "../../src/core/governance-policy.mjs";

const NOW = () => new Date("2026-08-06T10:00:00.000Z");

function config(defaultProfile = "standard", minimum = "minimal") {
  return { schemaVersion: "0.2", governance: { default: defaultProfile, minimum } };
}

function workItem(id, allowedPaths = [`src/${id.toLowerCase()}/**`]) {
  return {
    schemaVersion: "0.1", id, title: id, deliveryStatus: "ready", assuranceLevel: "unverified",
    workstreamId: "test", locked: false, objective: id, nonGoals: [], dependencies: [],
    contextRefs: [], allowedPaths, forbiddenPaths: [], acceptanceCriteria: [], requiredTests: [],
    rollback: { strategy: "revert_commit" },
  };
}

function stores(items, maxConcurrentExecutions = 3) {
  const registry = {
    schemaVersion: "0.1", authority: "controller", maxConcurrentExecutions, executions: [],
  };
  return {
    registry,
    registryStore: {
      async read() { return structuredClone(registry); },
      async update(mutator, options) {
        assert.equal(options.actor, "controller");
        const next = await mutator(structuredClone(registry));
        Object.assign(registry, structuredClone(next));
        return structuredClone(registry);
      },
    },
    workItemStore: {
      async list() { return items.map((data) => ({ data, body: "" })); },
      async read(id) {
        const data = items.find((item) => item.id === id);
        if (!data) throw new Error(`Unknown Work Item: ${id}`);
        return { data, body: "" };
      },
    },
  };
}

function writeInput(workItemId, overrides = {}) {
  return {
    executionId: `EXE-${workItemId}`,
    workItemId,
    mode: "write",
    runtime: "codex",
    agentId: "agent-1",
    branch: `codex/${workItemId.toLowerCase()}`,
    worktree: `C:/worktrees/${workItemId}`,
    baseCommit: "abcdef1",
    ...overrides,
  };
}

function evidence(changed = ["src/feature/index.mjs"]) {
  return {
    machineFacts: {
      commit: "abcdef2", commitExists: true, actualChangedFiles: changed,
      boundaryViolations: [], forbiddenPathViolations: [], baseCommitMatched: true,
      worktreeExists: true, worktreeClean: true, tests: [],
    },
    executorReport: {
      summary: "done", claimedChangedFiles: ["claimed/not-machine.mjs"], risks: [],
      unresolvedIssues: [], rollback: "revert",
    },
  };
}

test("registration enforces isolation, one Work Item binding, concurrency, and write paths", async () => {
  const first = workItem("WI-FIRST-001", ["src/shared/**"]);
  const conflict = workItem("WI-CONFLICT-001", ["src/shared/file.mjs"]);
  const parallel = workItem("WI-PARALLEL-001", ["src/other/**"]);
  const context = stores([first, conflict, parallel], 2);

  await assert.rejects(
    registerExecution(context.registryStore, context.workItemStore, writeInput(first.id, { branch: undefined }), { now: NOW }),
    /validation failed/,
  );
  const registered = await registerExecution(context.registryStore, context.workItemStore, writeInput(first.id), { now: NOW });
  assert.equal(registered.workItemId, first.id);
  assert.equal(registered.schemaVersion, "0.2");
  assert.equal(registered.policySnapshot.policy.profile, "standard");
  await assert.rejects(
    registerExecution(context.registryStore, context.workItemStore, writeInput(first.id, { executionId: "EXE-DUPLICATE-WORK" }), { now: NOW }),
    /already has an active Execution/,
  );
  await assert.rejects(
    registerExecution(context.registryStore, context.workItemStore, writeInput(conflict.id), { now: NOW }),
    /Write path conflict/,
  );
  await registerExecution(context.registryStore, context.workItemStore, writeInput(parallel.id), { now: NOW });
  await assert.rejects(
    registerExecution(context.registryStore, context.workItemStore, {
      executionId: "EXE-READ-001", workItemId: conflict.id, mode: "read-only", runtime: "codex", agentId: "agent-2",
      baseCommit: "abcdef1",
    }, { now: NOW }),
    /concurrency limit/,
  );
});

test("registration consumes Standard capabilities and rejects attempts to weaken them", async () => {
  const item = workItem("WI-POLICY-001");
  const context = stores([item]);
  const policy = resolveGovernancePolicy();
  await registerExecution(context.registryStore, context.workItemStore, writeInput(item.id), { policy });
  assert.equal(context.registry.executions.length, 1);

  const second = workItem("WI-POLICY-002");
  const secondContext = stores([second]);
  await assert.rejects(
    registerExecution(secondContext.registryStore, secondContext.workItemStore, writeInput(second.id), {
      policy: {
        profile: "standard",
        capabilities: { writeIsolationRequired: false },
      },
    }),
    /capability overrides are not supported/u,
  );
  assert.equal(secondContext.registry.executions.length, 0);
});

test("registration requires an unlocked ready or in-progress Work Item", async () => {
  const disallowed = ["planned", "implemented", "integrated", "closed", "cancelled"].map(
    (deliveryStatus, index) => ({
      ...workItem(`WI-STATUS-00${index + 1}`),
      deliveryStatus,
    }),
  );
  const locked = { ...workItem("WI-LOCKED-001"), locked: true };
  const context = stores([...disallowed, locked]);
  for (const item of disallowed) {
    await assert.rejects(
      registerExecution(context.registryStore, context.workItemStore, writeInput(item.id)),
      new RegExp(`cannot register an Execution from ${item.deliveryStatus}`),
    );
  }
  await assert.rejects(
    registerExecution(context.registryStore, context.workItemStore, writeInput(locked.id)),
    /Work Item is locked/,
  );
  assert.equal(context.registry.executions.length, 0);
});

test("read-only registration requires a baseline, rejects isolation, and persists machine modifications", async () => {
  const item = workItem("WI-READ-001");
  const context = stores([item]);
  await assert.rejects(registerExecution(context.registryStore, context.workItemStore, {
    executionId: "EXE-READ-BAD", workItemId: item.id, mode: "read-only", runtime: "codex",
    agentId: "reader", branch: "codex/not-allowed", baseCommit: "abcdef1",
  }), /must not specify branch or worktree/);
  await assert.rejects(registerExecution(context.registryStore, context.workItemStore, {
    executionId: "EXE-READ-NO-BASE", workItemId: item.id, mode: "read-only", runtime: "codex", agentId: "reader",
  }), /requires --base-commit/);
  const registered = await registerExecution(context.registryStore, context.workItemStore, {
    executionId: "EXE-READ-001", workItemId: item.id, mode: "read-only", runtime: "codex", agentId: "reader",
    baseCommit: "abcdef1",
  });
  assert.equal(registered.baseCommit, "abcdef1");
  await startExecution(context.registryStore, "EXE-READ-001", { now: NOW });
  const collected = await collectExecution(context.registryStore, context.workItemStore, "EXE-READ-001", {
    collector: async () => ({
      ...evidence(["src/changed.mjs"]),
      executorReport: { summary: "read", claimedChangedFiles: [], risks: [], unresolvedIssues: [], rollback: "" },
    }),
    now: NOW,
  });
  assert.deepEqual(collected.evidence.machineFacts.actualChangedFiles, ["src/changed.mjs"]);
});

test("collect and inspect use machine facts without exposing executor claims", async () => {
  const item = workItem("WI-FLOW-001", ["src/feature/**"]);
  const context = stores([item]);
  await registerExecution(context.registryStore, context.workItemStore, writeInput(item.id), { now: NOW });
  const snapshot = structuredClone(context.registry.executions[0].policySnapshot);
  await startExecution(context.registryStore, `EXE-${item.id}`, { now: NOW });
  await collectExecution(context.registryStore, context.workItemStore, `EXE-${item.id}`, {
    collector: async () => evidence(), now: NOW,
  });
  let inspectorInput;
  const inspection = await inspectExecution(context.registryStore, context.workItemStore, `EXE-${item.id}`, {
    inspector: async (input, policy) => {
      inspectorInput = input;
      assert.equal(policy, resolveGovernancePolicy());
      return { acceptable: true, verification: ["machine facts passed"] };
    },
    now: NOW,
  });
  assert.equal(inspection.acceptable, true);
  assert.equal("executorReport" in inspectorInput, false);
  assert.deepEqual(inspectorInput.machineFacts.actualChangedFiles, ["src/feature/index.mjs"]);
  assert.equal(context.registry.executions[0].status, "verification_pending");
  const transitionCount = context.registry.executions[0].transitions.length;
  await inspectExecution(context.registryStore, context.workItemStore, `EXE-${item.id}`, {
    inspector: async () => ({ acceptable: true, verification: ["machine facts passed"] }),
    now: NOW,
  });
  assert.equal(context.registry.executions[0].transitions.length, transitionCount);
  assert.deepEqual(context.registry.executions[0].policySnapshot, snapshot);
  await assert.rejects(
    startExecution(context.registryStore, `EXE-${item.id}`, { policy: "minimal" }),
    /cannot weaken or replace/u,
  );
});

test("only Controller decides and unacceptable machine facts block acceptance", async () => {
  const item = workItem("WI-DECIDE-001");
  const context = stores([item]);
  await registerExecution(context.registryStore, context.workItemStore, writeInput(item.id), {
    config: config("standard", "minimal"),
    now: () => new Date("2026-08-06T10:00:00.000Z"),
  });
  await startExecution(context.registryStore, `EXE-${item.id}`, { now: NOW });
  await collectExecution(context.registryStore, context.workItemStore, `EXE-${item.id}`, {
    collector: async () => evidence(), now: NOW,
  });
  const decision = {
    status: "accepted", actor: "controller", decidedAt: NOW().toISOString(), notes: "ok", verification: [],
  };
  await assert.rejects(decideExecution(context.registryStore, context.workItemStore, `EXE-${item.id}`, {
    ...decision, actor: "executor",
  }, { actor: "executor", inspector: async () => ({ acceptable: true, verification: [] }) }), /Only the Controller/);
  await assert.rejects(decideExecution(context.registryStore, context.workItemStore, `EXE-${item.id}`, decision, {
    inspector: async () => ({ acceptable: false, verification: ["boundary failed"] }), now: NOW,
  }), /cannot be accepted/);
});

test("retry appends a new execution and preserves rejected history", async () => {
  const item = { ...workItem("WI-RETRY-001"), deliveryStatus: "in_progress" };
  const context = stores([item]);
  const originalId = `EXE-${item.id}`;
  await registerExecution(context.registryStore, context.workItemStore, writeInput(item.id));
  await startExecution(context.registryStore, originalId, { now: NOW });
  await collectExecution(context.registryStore, context.workItemStore, originalId, {
    collector: async () => evidence(), now: NOW,
  });
  await decideExecution(context.registryStore, context.workItemStore, originalId, {
    status: "retry_required", actor: "controller", decidedAt: NOW().toISOString(), notes: "retry", verification: [],
  }, { inspector: async () => ({ acceptable: false, verification: ["test failed"] }), now: NOW });
  const snapshot = structuredClone(context.registry.executions[0]);
  const retried = await retryExecution(context.registryStore, context.workItemStore, originalId, {
    executionId: "EXE-RETRY-002", branch: "codex/retry-2", worktree: "C:/worktrees/retry-2", baseCommit: "abcdef3",
  }, {
    now: () => new Date("2026-08-06T11:00:00.000Z"),
    config: config("minimal", "minimal"),
  });
  assert.equal(retried.executionId, "EXE-RETRY-002");
  assert.equal(context.registry.executions.length, 2);
  assert.deepEqual(context.registry.executions[0], snapshot);
  assert.notDeepEqual(retried.policySnapshot, snapshot.policySnapshot);
  assert.equal(retried.policySnapshot.inputs.projectDefault, "minimal");
  await assert.rejects(closeExecution(context.registryStore, retried.executionId, { now: NOW }), /Illegal execution transition/);
  await closeExecution(context.registryStore, originalId, { now: NOW });
  assert.equal(context.registry.executions[0].status, "closed");
});

test("a rejected execution can close without completing its Work Item", async () => {
  const item = workItem("WI-REJECT-001");
  const context = stores([item]);
  const executionId = `EXE-${item.id}`;
  await registerExecution(context.registryStore, context.workItemStore, writeInput(item.id));
  await startExecution(context.registryStore, executionId, { now: NOW });
  await collectExecution(context.registryStore, context.workItemStore, executionId, {
    collector: async () => evidence(), now: NOW,
  });
  await decideExecution(context.registryStore, context.workItemStore, executionId, {
    status: "rejected", actor: "controller", decidedAt: NOW().toISOString(), notes: "reject", verification: [],
  }, { inspector: async () => ({ acceptable: false, verification: ["failed"] }), now: NOW });
  await closeExecution(context.registryStore, executionId, { now: NOW });
  assert.equal(context.registry.executions[0].status, "closed");
  assert.equal(context.registry.executions[0].controllerDecision.status, "rejected");
  assert.equal(item.deliveryStatus, "ready");
});

test("acceptance blocks a snapshot below the current project minimum", async () => {
  const item = workItem("WI-DRIFT-001");
  const context = stores([item]);
  const executionId = `EXE-${item.id}`;
  await registerExecution(context.registryStore, context.workItemStore, writeInput(item.id));
  const minimal = resolveGovernancePolicy("minimal");
  const snapshot = context.registry.executions[0].policySnapshot;
  snapshot.resolution.resolvedProfile = "minimal";
  snapshot.resolution.strengthenedForExecution = false;
  snapshot.resolution.reason = null;
  snapshot.policy = {
    schemaVersion: minimal.schemaVersion,
    profile: minimal.profile,
    profileVersion: minimal.profileVersion,
    safetyFloorVersion: minimal.safetyFloorVersion,
    dimensions: structuredClone(minimal.dimensions),
    safetyFloor: structuredClone(minimal.safetyFloor),
    capabilities: structuredClone(minimal.capabilities),
  };
  await startExecution(context.registryStore, executionId, { now: NOW });
  await collectExecution(context.registryStore, context.workItemStore, executionId, {
    collector: async () => evidence(), now: NOW,
  });
  await assert.rejects(decideExecution(context.registryStore, context.workItemStore, executionId, {
    status: "accepted", actor: "controller", decidedAt: NOW().toISOString(), notes: "ok", verification: [],
  }, {
    inspector: async () => ({ acceptable: true, verification: ["facts passed"] }),
    currentConfig: config("standard", "standard"),
    now: NOW,
  }), /below the current project minimum/u);
  assert.equal(context.registry.executions[0].status, "verification_pending");
  assert.equal(context.registry.executions[0].controllerDecision, null);
});
