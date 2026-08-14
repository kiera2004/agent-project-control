import { parseArgs } from "node:util";

import { readConfig } from "../core/config.mjs";
import { createEvidenceInspector } from "../core/evidence.mjs";
import { findWritePathConflicts, getReadyWorkItems } from "../core/work-items.mjs";
import { getRepositoryFacts } from "../git/repository-facts.mjs";
import { ExecutionRegistryStore } from "../storage/execution-registry-store.mjs";
import { WorkItemStore } from "../storage/work-item-store.mjs";
import { executionPolicySummary, policyFromExecution } from "../core/policy-snapshot.mjs";

const ACTIVE_EXECUTION_STATUSES = new Set(["registered", "running", "evidence_returned", "verification_pending", "verified"]);
const ACTIVE_WORK_ITEM_STATUSES = new Set(["in_progress", "implemented", "integrated"]);
const TERMINAL_WORK_ITEM_STATUSES = new Set(["closed", "cancelled"]);
const COMPLETE_DEPENDENCY_STATUSES = new Set(["integrated", "closed"]);

function summarizeWorkItem(item) {
  return {
    id: item.id,
    title: item.title,
    deliveryStatus: item.deliveryStatus,
    assuranceLevel: item.assuranceLevel,
    workstreamId: item.workstreamId,
  };
}

function acceptanceState(execution, workItem, config) {
  const policy = executionPolicySummary(execution, config);
  if (policy.belowCurrentMinimum && execution.controllerDecision?.status !== "accepted") {
    return { state: "policy_drift", issues: ["policy_minimum_drift"] };
  }
  if (!execution.evidence && ["registered", "running"].includes(execution.status)) {
    return { state: "verification_incomplete", issues: [] };
  }
  const inspection = execution.evidence
    ? createEvidenceInspector(execution.evidence.executorReport)({
      execution,
      workItem,
      machineFacts: execution.evidence.machineFacts,
      executorReport: execution.evidence.executorReport,
    }, policyFromExecution(execution))
    : { acceptable: false, verification: ["evidence_missing"] };
  const issues = inspection.acceptable ? [] : inspection.verification;
  if (execution.controllerDecision?.status === "rejected") return { state: "rejected", issues };
  if (execution.controllerDecision?.status === "retry_required") return { state: "retry_required", issues };
  if (execution.status === "failed") return { state: "failed", issues };
  if (!inspection.acceptable) return { state: "evidence_invalid", issues };
  if (execution.controllerDecision?.status === "accepted" && ["verified", "closed"].includes(execution.status)) {
    return { state: "accepted", issues: [] };
  }
  return { state: "verification_incomplete", issues: [] };
}

function summarizeExecution(execution, workItem, config) {
  const acceptance = acceptanceState(execution, workItem, config);
  const policy = executionPolicySummary(execution, config);
  return {
    executionId: execution.executionId,
    workItemId: execution.workItemId,
    mode: execution.mode,
    runtime: execution.runtime,
    status: execution.status,
    decision: execution.controllerDecision?.status ?? null,
    acceptanceState: acceptance.state,
    issues: acceptance.issues,
    policy,
  };
}

function latestExecution(executions) {
  return executions.at(-1) ?? null;
}

function recommendationFor(brief) {
  const verified = brief.executions.active.find((execution) => execution.status === "verified" && execution.acceptanceState === "accepted");
  if (verified) return [`Close accepted Execution ${verified.executionId}.`];
  const incomplete = brief.executions.incompleteAcceptance;
  const awaitingController = incomplete.find((execution) => ["evidence_returned", "verification_pending", "verified"].includes(execution.status));
  if (awaitingController) return [`Inspect and decide Execution ${awaitingController.executionId}.`];
  const retry = incomplete.find((execution) => ["failed", "rejected", "retry_required", "evidence_invalid", "policy_drift"].includes(execution.acceptanceState));
  if (retry) return [`Resolve ${retry.acceptanceState} for Execution ${retry.executionId}; register a new Execution for retry.`];
  const running = brief.executions.active.find((execution) => ["registered", "running"].includes(execution.status));
  if (running) {
    const steps = [`Continue Execution ${running.executionId} and collect evidence when it finishes.`];
    if (brief.workItems.readyToStart[0]) steps.push(`Start ready Work Item ${brief.workItems.readyToStart[0].id} in parallel.`);
    return steps;
  }
  const activeWithoutExecution = brief.workItems.active.find((item) => !brief.executions.active.some((execution) => execution.workItemId === item.id));
  if (activeWithoutExecution) return [`Register an Execution for active Work Item ${activeWithoutExecution.id}.`];
  if (brief.workItems.readyToStart[0]) return [`Start ready Work Item ${brief.workItems.readyToStart[0].id}.`];
  if (brief.workItems.blocked[0]) return [`Resolve blockers for Work Item ${brief.workItems.blocked[0].id}.`];
  return ["Create a Work Item before changing project code."];
}

export async function takeoverProject({ cwd = process.cwd(), controlDir = ".agent-control" } = {}) {
  const repository = await getRepositoryFacts({ cwd });
  const { config, paths } = await readConfig(repository.root, controlDir);
  const [storedItems, registry] = await Promise.all([
    new WorkItemStore(paths).list(),
    new ExecutionRegistryStore(paths).read(),
  ]);
  const items = storedItems.map(({ data }) => data).sort((left, right) => left.id.localeCompare(right.id));
  const itemsById = new Map(items.map((item) => [item.id, item]));
  const executionsByWorkItem = new Map();
  for (const execution of registry.executions) {
    const executions = executionsByWorkItem.get(execution.workItemId) ?? [];
    executions.push(execution);
    executionsByWorkItem.set(execution.workItemId, executions);
  }
  const readyIds = new Set(getReadyWorkItems(items, registry).map((item) => item.id));

  const active = [];
  const readyToStart = [];
  const blocked = [];
  for (const item of items) {
    if (TERMINAL_WORK_ITEM_STATUSES.has(item.deliveryStatus)) continue;
    const itemExecutions = executionsByWorkItem.get(item.id) ?? [];
    const currentExecution = latestExecution(itemExecutions);
    const reasons = [];
    if (item.locked) reasons.push("work_item_locked");
    for (const dependencyId of item.dependencies) {
      const dependency = itemsById.get(dependencyId);
      if (!dependency) reasons.push(`missing_dependency:${dependencyId}`);
      else if (!COMPLETE_DEPENDENCY_STATUSES.has(dependency.deliveryStatus)) reasons.push(`dependency_not_complete:${dependencyId}`);
    }
    if (item.deliveryStatus === "ready") {
      for (const conflict of findWritePathConflicts(item, items, registry)) {
        reasons.push(`write_path_conflict:${conflict.executionId}`);
      }
    }
    const currentAcceptance = currentExecution ? acceptanceState(currentExecution, item, config) : null;
    if (currentExecution && !ACTIVE_EXECUTION_STATUSES.has(currentExecution.status) && currentAcceptance.state !== "accepted") {
      reasons.push(`execution_${currentAcceptance.state}:${currentExecution.executionId}`);
    }
    if (currentExecution && ACTIVE_EXECUTION_STATUSES.has(currentExecution.status) && currentAcceptance.state === "evidence_invalid") {
      reasons.push(`execution_evidence_invalid:${currentExecution.executionId}`);
    }
    if (currentExecution && currentAcceptance.state === "policy_drift") {
      reasons.push(`execution_policy_drift:${currentExecution.executionId}`);
    }
    if (reasons.length > 0) {
      blocked.push({ ...summarizeWorkItem(item), reasons });
    } else if (ACTIVE_WORK_ITEM_STATUSES.has(item.deliveryStatus) || itemExecutions.some((execution) => ACTIVE_EXECUTION_STATUSES.has(execution.status))) {
      active.push(summarizeWorkItem(item));
    } else if (readyIds.has(item.id)) {
      readyToStart.push(summarizeWorkItem(item));
    } else if (item.deliveryStatus === "planned") {
      blocked.push({ ...summarizeWorkItem(item), reasons: ["delivery_status_planned"] });
    }
  }

  const executionSummaries = registry.executions.map((execution) => summarizeExecution(
    execution,
    itemsById.get(execution.workItemId),
    config,
  ));
  const belongsToTerminalWorkItem = (execution) => {
    const workItem = itemsById.get(execution.workItemId);
    return workItem ? TERMINAL_WORK_ITEM_STATUSES.has(workItem.deliveryStatus) : false;
  };
  const supersededExecutionIds = new Set();
  for (let index = 0; index < executionSummaries.length; index += 1) {
    const execution = executionSummaries[index];
    if (execution.acceptanceState === "accepted") continue;
    if (executionSummaries.slice(index + 1).some((later) => (
      later.workItemId === execution.workItemId && later.acceptanceState === "accepted"
    ))) {
      supersededExecutionIds.add(execution.executionId);
    }
  }
  const brief = {
    project: { name: config.project.name, controlDir: paths.controlDir },
    git: {
      branch: repository.branch,
      head: repository.head,
      dirty: repository.dirty,
      detached: repository.detached,
    },
    workItems: { active, readyToStart, blocked },
    executions: {
      active: executionSummaries.filter((execution) => ACTIVE_EXECUTION_STATUSES.has(execution.status)),
      incompleteAcceptance: executionSummaries.filter((execution) => (
        execution.acceptanceState !== "accepted"
        && execution.status !== "cancelled"
        && !belongsToTerminalWorkItem(execution)
        && !supersededExecutionIds.has(execution.executionId)
      )),
    },
    recommendedNextSteps: [],
    contextRefs: [],
  };
  brief.recommendedNextSteps = recommendationFor(brief);

  const recommendedWorkItemId = extractRecommendedWorkItemId(brief.recommendedNextSteps[0])
    ?? brief.executions.active.find((execution) => execution.executionId === extractRecommendedExecutionId(brief.recommendedNextSteps[0]))?.workItemId
    ?? brief.executions.incompleteAcceptance.find((execution) => execution.executionId === extractRecommendedExecutionId(brief.recommendedNextSteps[0]))?.workItemId
    ?? brief.executions.incompleteAcceptance[0]?.workItemId
    ?? brief.workItems.active[0]?.id
    ?? brief.workItems.readyToStart[0]?.id
    ?? null;
  brief.contextRefs = recommendedWorkItemId ? [...(itemsById.get(recommendedWorkItemId)?.contextRefs ?? [])] : [];
  return brief;
}

function extractRecommendedWorkItemId(recommendation) {
  return recommendation?.match(/Work Item ([A-Z][A-Z0-9-]+)/u)?.[1] ?? null;
}

function extractRecommendedExecutionId(recommendation) {
  return recommendation?.match(/Execution (EXE-[A-Za-z0-9_-]+)/u)?.[1] ?? null;
}

function renderList(items, render) {
  return items.length === 0 ? "  (none)" : items.map((item) => `  - ${render(item)}`).join("\n");
}

export function formatTakeoverText(brief) {
  return [
    `Project: ${brief.project.name}`,
    `Git: ${brief.git.branch ?? "detached"} @ ${brief.git.head} (${brief.git.dirty ? "dirty" : "clean"})`,
    "Active Work Items:",
    renderList(brief.workItems.active, (item) => `${item.id} [${item.deliveryStatus}/${item.assuranceLevel}] ${item.title}`),
    "Active Executions:",
    renderList(brief.executions.active, (execution) => `${execution.executionId} -> ${execution.workItemId} [${execution.status}; ${execution.acceptanceState}; ${execution.policy.profile}@${execution.policy.profileVersion}${execution.policy.belowCurrentMinimum ? "; below current minimum" : ""}]`),
    "Ready to start:",
    renderList(brief.workItems.readyToStart, (item) => `${item.id} ${item.title}`),
    "Blocked Work Items:",
    renderList(brief.workItems.blocked, (item) => `${item.id}: ${item.reasons.join(", ")}`),
    "Incomplete acceptance:",
    renderList(brief.executions.incompleteAcceptance, (execution) => `${execution.executionId}: ${execution.acceptanceState}${execution.issues.length ? ` (${execution.issues.join(", ")})` : ""}`),
    "Recommended next step:",
    ...brief.recommendedNextSteps.map((step) => `  - ${step}`),
    "Recommended contextRefs:",
    renderList(brief.contextRefs, (contextRef) => contextRef),
  ].join("\n");
}

export async function runTakeoverCommand(args, { cwd = process.cwd(), io = console } = {}) {
  try {
    const { values } = parseArgs({
      args,
      strict: true,
      allowPositionals: false,
      options: {
        json: { type: "boolean", default: false },
        "control-dir": { type: "string", default: ".agent-control" },
      },
    });
    const brief = await takeoverProject({ cwd, controlDir: values["control-dir"] });
    io.log(values.json ? JSON.stringify(brief, null, 2) : formatTakeoverText(brief));
    return 0;
  } catch (error) {
    io.error(`takeover failed: ${error.message}`);
    return 1;
  }
}
