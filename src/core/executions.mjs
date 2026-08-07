import { assertSchema } from "../schema/validator.mjs";
import { assertExecutionTransition } from "./lifecycle.mjs";
import {
  assertPolicySnapshotUnchanged,
  createExecutionPolicySnapshot,
  executionPolicySummary,
  policyFromExecution,
} from "./policy-snapshot.mjs";
import { findWritePathConflicts } from "./work-items.mjs";
import { executeRegisteredTest } from "./evidence.mjs";

const ACTIVE_STATUSES = new Set([
  "registered",
  "running",
  "evidence_returned",
  "verification_pending",
  "verified",
]);

function timestamp(now) {
  const value = typeof now === "function" ? now() : now ?? new Date();
  return (value instanceof Date ? value : new Date(value)).toISOString();
}

function dataOf(record) {
  return record?.data ?? record;
}

function requireController(actor) {
  if (actor !== "controller") throw new Error("Only the Controller may perform this operation");
}

function findExecution(registry, executionId) {
  const index = registry.executions.findIndex((execution) => execution.executionId === executionId);
  if (index === -1) throw new Error(`Unknown Execution: ${executionId}`);
  return { execution: registry.executions[index], index };
}

function transition(execution, to, actor, now, changes = {}) {
  assertExecutionTransition(execution.status, to);
  return {
    ...execution,
    ...changes,
    status: to,
    transitions: [
      ...execution.transitions,
      { from: execution.status, to, at: timestamp(now), actor },
    ],
  };
}

function nextExecutionId(registry, now) {
  const day = timestamp(now).slice(0, 10).replaceAll("-", "");
  const prefix = `EXE-${day}-`;
  const used = new Set(registry.executions.map(({ executionId }) => executionId));
  let sequence = 1;
  while (used.has(`${prefix}${String(sequence).padStart(3, "0")}`)) sequence += 1;
  return `${prefix}${String(sequence).padStart(3, "0")}`;
}

function normalizeRegistration(input, executionId, policy, policySnapshot) {
  const mode = input.mode;
  const capabilities = policy.capabilities;
  if (
    capabilities.readOnlyIsolationForbidden
    && mode === "read-only"
    && [input.branch, input.worktree].some((value) => value != null)
  ) {
    throw new Error("Read-only Execution must not specify branch or worktree");
  }
  if (capabilities.readOnlyBaselineRequired && mode === "read-only" && !input.baseCommit) {
    throw new Error("Read-only Execution requires --base-commit as its starting HEAD baseline");
  }
  return {
    schemaVersion: "0.2",
    executionId,
    workItemId: input.workItemId,
    executorType: "coding_agent",
    runtime: input.runtime,
    agentId: input.agentId,
    mode,
    status: "registered",
    branch: mode === "write" && capabilities.writeIsolationRequired ? input.branch ?? null : null,
    worktree: mode === "write" && capabilities.writeIsolationRequired ? input.worktree ?? null : null,
    baseCommit: input.baseCommit ?? null,
    startedAt: null,
    finishedAt: null,
    transitions: [],
    testRuns: [],
    evidence: null,
    controllerDecision: null,
    policySnapshot: structuredClone(policySnapshot),
  };
}

function assertRegistrationAllowed(registry, execution, workItems, policy) {
  const capabilities = policy.capabilities;
  if (registry.executions.some(({ executionId }) => executionId === execution.executionId)) {
    throw new Error(`Duplicate Execution ID: ${execution.executionId}`);
  }
  const workItem = workItems.find((item) => item.id === execution.workItemId);
  if (!workItem) throw new Error(`Unknown Work Item: ${execution.workItemId}`);
  if (workItem.locked) throw new Error(`Work Item is locked: ${execution.workItemId}`);
  if (!["ready", "in_progress"].includes(workItem.deliveryStatus)) {
    throw new Error(
      `Work Item ${execution.workItemId} cannot register an Execution from ${workItem.deliveryStatus}`,
    );
  }
  const active = registry.executions.filter(({ status }) => ACTIVE_STATUSES.has(status));
  if (capabilities.concurrencyLimitEnforced && active.length >= registry.maxConcurrentExecutions) {
    throw new Error(`Execution concurrency limit reached: ${registry.maxConcurrentExecutions}`);
  }
  if (
    capabilities.oneActiveExecutionPerWorkItem
    && active.some(({ workItemId }) => workItemId === execution.workItemId)
  ) {
    throw new Error(`Work Item already has an active Execution: ${execution.workItemId}`);
  }
  if (capabilities.writePathConflictsEnforced && execution.mode === "write") {
    const conflicts = findWritePathConflicts(workItem, workItems, registry);
    if (conflicts.length > 0) {
      throw new Error(`Write path conflict with ${conflicts.map(({ executionId }) => executionId).join(", ")}`);
    }
  }
}

export async function registerExecution(registryStore, workItemStore, input, options = {}) {
  requireController(options.actor ?? "controller");
  const workItems = (await workItemStore.list()).map(dataOf);
  const workItem = workItems.find((item) => item.id === input.workItemId);
  if (!workItem) throw new Error(`Unknown Work Item: ${input.workItemId}`);
  const policySnapshot = options.policySnapshot ?? createExecutionPolicySnapshot({
    config: options.config ?? {},
    workItem,
    now: options.now,
  });
  const policy = policyFromExecution({ schemaVersion: "0.2", policySnapshot }, options.policy);
  let created;
  await registryStore.update(async (registry) => {
    const executionId = input.executionId ?? nextExecutionId(registry, options.now);
    created = normalizeRegistration(input, executionId, policy, policySnapshot);
    await assertSchema("execution", created);
    assertRegistrationAllowed(registry, created, workItems, policy);
    registry.executions.push(created);
    return registry;
  }, { actor: "controller" });
  return structuredClone(created);
}

async function updateExecution(registryStore, executionId, actor, updater) {
  let updated;
  await registryStore.update(async (registry) => {
    const found = findExecution(registry, executionId);
    updated = await updater(structuredClone(found.execution));
    assertPolicySnapshotUnchanged(found.execution, updated);
    await assertSchema("execution", updated);
    registry.executions[found.index] = updated;
    return registry;
  }, { actor });
  return structuredClone(updated);
}

export async function startExecution(registryStore, executionId, options = {}) {
  const actor = options.actor ?? "controller";
  requireController(actor);
  return updateExecution(registryStore, executionId, actor, (execution) => {
    policyFromExecution(execution, options.policy);
    return transition(execution, "running", actor, options.now, { startedAt: timestamp(options.now) });
  });
}

export async function collectExecution(registryStore, workItemStore, executionId, options = {}) {
  const actor = options.actor ?? "controller";
  requireController(actor);
  if (typeof options.collector !== "function") throw new TypeError("An evidence collector is required");
  const registry = await registryStore.read();
  const { execution } = findExecution(registry, executionId);
  const policy = policyFromExecution(execution, options.policy);
  if (execution.status !== "running") throw new Error(`Execution ${executionId} is not running`);
  const workItem = dataOf(await workItemStore.read(execution.workItemId));
  const evidence = await options.collector(
    { execution: structuredClone(execution), workItem: structuredClone(workItem) },
    policy,
  );
  await assertSchema("evidence", evidence);
  return updateExecution(registryStore, executionId, actor, (current) => {
    if (current.status !== "running") throw new Error(`Execution changed while evidence was collected: ${executionId}`);
    return transition(current, "evidence_returned", actor, options.now, { evidence });
  });
}

export async function testExecution(registryStore, workItemStore, executionId, command, options = {}) {
  const actor = options.actor ?? "controller";
  requireController(actor);
  const registry = await registryStore.read();
  const { execution } = findExecution(registry, executionId);
  policyFromExecution(execution, options.policy);
  if (!new Set(["running", "evidence_returned"]).has(execution.status)) {
    throw new Error(`Execution ${executionId} cannot record tests from ${execution.status}`);
  }
  const initialStatus = execution.status;
  const workItem = dataOf(await workItemStore.read(execution.workItemId));
  const result = await executeRegisteredTest(command, {
    requiredTests: workItem.requiredTests,
    cwd: execution.mode === "write" ? execution.worktree : options.repositoryRoot,
    now: options.now,
    execFileImplementation: options.execFileImplementation,
  });
  return updateExecution(registryStore, executionId, actor, (current) => {
    if (current.status !== initialStatus) {
      throw new Error(`Execution changed while its test was running: ${executionId}`);
    }
    const record = {
      command: [...result.command],
      exitCode: result.exitCode,
      startedAt: result.startedAt,
      finishedAt: result.finishedAt,
    };
    if (current.status === "running") {
      return { ...current, testRuns: [...(current.testRuns ?? []), record] };
    }
    return {
      ...current,
      evidence: {
        ...current.evidence,
        machineFacts: {
          ...current.evidence.machineFacts,
          tests: [...current.evidence.machineFacts.tests, record],
        },
      },
    };
  });
}

function machineInspectionInput(execution, workItem) {
  return Object.freeze({
    execution: Object.freeze({
      executionId: execution.executionId,
      workItemId: execution.workItemId,
      mode: execution.mode,
      branch: execution.branch,
      worktree: execution.worktree,
      baseCommit: execution.baseCommit,
    }),
    workItem: structuredClone(workItem),
    machineFacts: structuredClone(execution.evidence.machineFacts),
  });
}

export async function inspectExecution(registryStore, workItemStore, executionId, options = {}) {
  const actor = options.actor ?? "controller";
  requireController(actor);
  if (typeof options.inspector !== "function") throw new TypeError("An evidence inspector is required");
  const registry = await registryStore.read();
  const { execution } = findExecution(registry, executionId);
  const policy = policyFromExecution(execution, options.policy);
  if (!execution.evidence) throw new Error(`Execution has no evidence: ${executionId}`);
  if (!["evidence_returned", "verification_pending"].includes(execution.status)) {
    throw new Error(`Execution ${executionId} cannot be inspected from ${execution.status}`);
  }
  const workItem = dataOf(await workItemStore.read(execution.workItemId));
  const inspection = await options.inspector(machineInspectionInput(execution, workItem), policy);
  if (!inspection || typeof inspection.acceptable !== "boolean" || !Array.isArray(inspection.verification)) {
    throw new Error("Inspector must return { acceptable, verification }");
  }
  if (execution.status === "evidence_returned") {
    await updateExecution(registryStore, executionId, actor, (current) => {
      if (current.status === "verification_pending") return current;
      if (current.status !== "evidence_returned") {
        throw new Error(`Execution changed while evidence was inspected: ${executionId}`);
      }
      return transition(current, "verification_pending", actor, options.now);
    });
  }
  return structuredClone(inspection);
}

export async function decideExecution(registryStore, workItemStore, executionId, decision, options = {}) {
  const actor = options.actor ?? decision.actor;
  requireController(actor);
  if (decision.actor !== "controller") throw new Error("Controller Decision actor must be controller");
  await assertSchema("controllerDecision", decision);
  const inspection = await inspectExecution(registryStore, workItemStore, executionId, {
    actor,
    inspector: options.inspector,
    policy: options.policy,
    now: options.now,
  });
  if (decision.status === "accepted" && !inspection.acceptable) {
    throw new Error("Execution cannot be accepted because machine evidence is not acceptable");
  }
  if (
    decision.status === "accepted"
    && executionPolicySummary(getExecution(await registryStore.read(), executionId), options.currentConfig).belowCurrentMinimum
  ) {
    throw new Error("Execution cannot be accepted because its policy snapshot is below the current project minimum");
  }
  const to = decision.status === "accepted" ? "verified" : "failed";
  return updateExecution(registryStore, executionId, actor, (execution) => transition(
    execution,
    to,
    actor,
    options.now,
    {
      controllerDecision: { ...decision, verification: structuredClone(inspection.verification) },
      ...(to === "failed" ? { finishedAt: timestamp(options.now) } : {}),
    },
  ));
}

export async function closeExecution(registryStore, executionId, options = {}) {
  const actor = options.actor ?? "controller";
  requireController(actor);
  return updateExecution(registryStore, executionId, actor, (execution) => {
    policyFromExecution(execution, options.policy);
    return transition(execution, "closed", actor, options.now, { finishedAt: timestamp(options.now) });
  });
}

export async function retryExecution(registryStore, workItemStore, executionId, input, options = {}) {
  const actor = options.actor ?? "controller";
  requireController(actor);
  const registry = await registryStore.read();
  const { execution: previous } = findExecution(registry, executionId);
  policyFromExecution(previous, options.policy);
  if (previous.controllerDecision?.status !== "retry_required" || !["failed", "closed"].includes(previous.status)) {
    throw new Error(`Execution is not eligible for retry: ${executionId}`);
  }
  return registerExecution(registryStore, workItemStore, {
    executionId: input.executionId,
    workItemId: previous.workItemId,
    mode: previous.mode,
    runtime: input.runtime ?? previous.runtime,
    agentId: input.agentId ?? previous.agentId,
    branch: input.branch,
    worktree: input.worktree,
    baseCommit: input.baseCommit,
  }, {
    actor,
    now: options.now,
    policy: options.policy,
    policySnapshot: options.policySnapshot,
    config: options.config,
  });
}

export function getExecution(registry, executionId) {
  return structuredClone(findExecution(registry, executionId).execution);
}
