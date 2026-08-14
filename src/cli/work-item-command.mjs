import { readFile } from "node:fs/promises";
import YAML from "yaml";
import { getChangedFiles } from "../git/diff-facts.mjs";
import { getRepositoryFacts } from "../git/repository-facts.mjs";
import { getControlPaths, resolveRepositoryPath } from "../storage/control-paths.mjs";
import { ExecutionRegistryStore } from "../storage/execution-registry-store.mjs";
import { WorkItemStore } from "../storage/work-item-store.mjs";
import { archiveWorkItems, listArchivedWorkItems, readArchivedWorkItem } from "../storage/work-item-archive.mjs";
import {
  appendStoredWorkItemGovernanceEvent,
  createWorkItem,
  findWritePathConflicts,
  getReadyWorkItems,
  updateWorkItemStatus,
  validateStoredWorkItem,
} from "../core/work-items.mjs";
import { resolveGovernancePolicyForWorkItem } from "../core/governance-policy.mjs";
import {
  createMinimalGovernanceEvent,
  evaluateMinimalEligibility,
  finishMinimalFlow,
  latestMinimalStartEvent,
  minimalPolicyRecord,
} from "../core/minimal-flow.mjs";

const ACTIVE_EXECUTION_STATUSES = new Set([
  "registered",
  "running",
  "evidence_returned",
  "verification_pending",
  "verified",
]);

function parseDraft(source) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)([\s\S]*)$/.exec(source);
  if (match) return { data: YAML.parse(match[1]), body: match[2] };
  return { data: YAML.parse(source), body: "" };
}

function optionValue(args, name) {
  const index = args.indexOf(name);
  if (index === -1 || !args[index + 1]) throw new Error(`Missing required option ${name}`);
  return args[index + 1];
}

function statusOptions(args) {
  const updates = {};
  for (let index = 0; index < args.length; index += 1) {
    const option = args[index];
    if (!["--delivery-status", "--assurance-level"].includes(option)) {
      throw new Error(`Unknown set-status option: ${option}`);
    }
    if (!args[index + 1] || args[index + 1].startsWith("--")) {
      throw new Error(`Missing required option ${option}`);
    }
    const field = option === "--delivery-status" ? "deliveryStatus" : "assuranceLevel";
    if (updates[field] !== undefined) throw new Error(`Duplicate option ${option}`);
    updates[field] = args[index + 1];
    index += 1;
  }
  if (Object.keys(updates).length === 0) {
    throw new Error("set-status requires --delivery-status and/or --assurance-level");
  }
  return updates;
}

function printable(record) {
  return record?.data ?? record;
}

function timestamp(now) {
  const value = typeof now === "function" ? now() : now ?? new Date();
  return (value instanceof Date ? value : new Date(value)).toISOString();
}

function assertSingleId(action, args) {
  if (!args[0]) throw new Error("Work Item ID is required");
  if (args.length !== 1) throw new Error(`work-item ${action} accepts only a Work Item ID`);
  return args[0];
}

async function loadProjectConfig(paths, options) {
  if (options.config) return structuredClone(options.config);
  return YAML.parse(await readFile(paths.config, "utf8"));
}

function repositoryState(facts) {
  return { branch: facts.branch, head: facts.head, clean: !facts.dirty };
}

function controllerWorkItemPath(paths, id) {
  return `${paths.controlDir}/work-items/${id}.md`.replaceAll("\\", "/");
}

function activeWriters(registry) {
  return registry.executions.filter(
    (execution) => execution.mode === "write" && ACTIVE_EXECUTION_STATUSES.has(execution.status),
  );
}

function standardGuidance(selection) {
  return {
    status: "upgrade_required",
    resolvedProfile: selection.resolvedProfile,
    recommendation: "Use the Standard Execution flow: execution register, start, collect, inspect, decide, and close.",
    executionCreated: false,
  };
}

async function persistMinimalOutcome({
  store,
  workItem,
  selection,
  phase,
  outcome,
  reasons,
  baseline,
  repositoryState: finalState = null,
  actualChangedFiles = [],
  boundaryViolations = [],
  forbiddenPathViolations = [],
  now,
  updates = {},
}) {
  const event = createMinimalGovernanceEvent({
    phase,
    outcome,
    recordedAt: timestamp(now),
    policy: minimalPolicyRecord(selection),
    reasons,
    baseline,
    repositoryState: finalState,
    actualChangedFiles,
    boundaryViolations,
    forbiddenPathViolations,
  });
  const persisted = await appendStoredWorkItemGovernanceEvent(store, workItem.id, event, updates);
  return { event, persisted };
}

async function minimalContext({ store, registryStore, paths, options, workItem }) {
  const [config, items, registry, facts] = await Promise.all([
    loadProjectConfig(paths, options),
    store.list(),
    registryStore.read(),
    (options.getRepositoryFacts ?? getRepositoryFacts)({ cwd: paths.repositoryRoot }),
  ]);
  const normalizedItems = items.map(printable);
  const selection = resolveGovernancePolicyForWorkItem({ config, workItem });
  const writers = activeWriters(registry);
  const conflicts = findWritePathConflicts(workItem, normalizedItems, registry);
  return { config, conflicts, facts, items: normalizedItems, registry, selection, writers };
}

async function beginMinimalWorkItem({ store, registryStore, paths, options, id }) {
  const record = await store.read(id);
  const workItem = record.data;
  if (workItem.deliveryStatus !== "ready") {
    throw new Error(`work-item begin requires ready status, got ${workItem.deliveryStatus}`);
  }
  const context = await minimalContext({ store, registryStore, paths, options, workItem });
  const baseline = repositoryState(context.facts);
  if (context.selection.policy.capabilities.executionRegistrationRequired) {
    if (workItem.schemaVersion !== "0.2") return standardGuidance(context.selection);
    const { event, persisted } = await persistMinimalOutcome({
      store,
      workItem,
      selection: context.selection,
      phase: "begin",
      outcome: "upgrade_required",
      reasons: ["standard_policy_required"],
      baseline,
      now: options.now,
    });
    return { ...standardGuidance(context.selection), event, workItem: persisted.data };
  }
  if (workItem.schemaVersion !== "0.2") {
    throw new Error("Minimal begin requires Work Item schemaVersion 0.2");
  }
  const eligibility = evaluateMinimalEligibility({
    policy: context.selection.policy,
    workItem,
    repositoryFacts: context.facts,
    activeWriters: context.writers,
    pathConflicts: context.conflicts,
  });
  const outcome = eligibility.eligible
    ? "started"
    : eligibility.action === "escalate_standard" ? "upgrade_required" : "stop_required";
  const reasons = [...eligibility.escalationReasons, ...eligibility.stopReasons];
  const { event, persisted } = await persistMinimalOutcome({
    store,
    workItem,
    selection: context.selection,
    phase: "begin",
    outcome,
    reasons,
    baseline,
    now: options.now,
    updates: outcome === "started"
      ? { deliveryStatus: "in_progress", assuranceLevel: "unverified" }
      : {},
  });
  return {
    status: outcome,
    resolvedProfile: context.selection.resolvedProfile,
    reasons,
    baseline,
    event,
    workItem: persisted.data,
    executionCreated: false,
    ...(outcome === "upgrade_required" ? standardGuidance(context.selection) : {}),
  };
}

async function finishMinimalWorkItem({ store, registryStore, paths, options, id }) {
  const record = await store.read(id);
  const workItem = record.data;
  if (workItem.schemaVersion !== "0.2") {
    throw new Error("Minimal finish requires Work Item schemaVersion 0.2");
  }
  if (workItem.deliveryStatus !== "in_progress") {
    throw new Error(`work-item finish requires in_progress status, got ${workItem.deliveryStatus}`);
  }
  const startEvent = latestMinimalStartEvent(workItem);
  if (!startEvent) throw new Error(`Work Item ${id} has no successful Minimal begin event`);
  const context = await minimalContext({ store, registryStore, paths, options, workItem });
  const finalState = repositoryState(context.facts);
  const baseline = startEvent.baseline;

  if (context.selection.policy.capabilities.executionRegistrationRequired) {
    const { event, persisted } = await persistMinimalOutcome({
      store,
      workItem,
      selection: context.selection,
      phase: "finish",
      outcome: "upgrade_required",
      reasons: ["standard_policy_required"],
      baseline,
      repositoryState: finalState,
      now: options.now,
    });
    return { ...standardGuidance(context.selection), event, workItem: persisted.data };
  }

  const eligibility = evaluateMinimalEligibility({
    policy: context.selection.policy,
    workItem,
    repositoryFacts: { ...context.facts, dirty: false },
    activeWriters: context.writers,
    pathConflicts: context.conflicts,
  });
  if (!eligibility.eligible) {
    const outcome = eligibility.action === "escalate_standard" ? "upgrade_required" : "stop_required";
    const reasons = [...eligibility.escalationReasons, ...eligibility.stopReasons];
    const { event, persisted } = await persistMinimalOutcome({
      store,
      workItem,
      selection: context.selection,
      phase: "finish",
      outcome,
      reasons,
      baseline,
      repositoryState: finalState,
      now: options.now,
    });
    return {
      status: outcome,
      reasons,
      event,
      workItem: persisted.data,
      executionCreated: false,
      ...(outcome === "upgrade_required" ? standardGuidance(context.selection) : {}),
    };
  }

  const changedFiles = await (options.getChangedFiles ?? getChangedFiles)({
    cwd: paths.repositoryRoot,
    baseCommit: baseline.head,
    head: context.facts.head,
    includeWorkingTree: true,
  });
  const controlPath = controllerWorkItemPath(paths, id);
  const machineChangedFiles = changedFiles.filter((filePath) => filePath.replaceAll("\\", "/") !== controlPath);
  const result = finishMinimalFlow({
    policy: context.selection.policy,
    workItem,
    baseline: {
      branch: baseline.branch,
      head: baseline.head,
      dirty: !baseline.clean,
      attributable: baseline.clean,
    },
    repositoryFacts: context.facts,
    changedFiles: machineChangedFiles,
    checks: [],
    requestedAssuranceLevel: "unverified",
  });
  const outcome = result.finished ? "finished" : "stop_required";
  const { event, persisted } = await persistMinimalOutcome({
    store,
    workItem,
    selection: context.selection,
    phase: "finish",
    outcome,
    reasons: result.blockers,
    baseline,
    repositoryState: finalState,
    actualChangedFiles: result.actualChangedFiles,
    boundaryViolations: result.boundaryViolations,
    forbiddenPathViolations: result.forbiddenPathViolations,
    now: options.now,
    updates: result.finished
      ? { deliveryStatus: "implemented", assuranceLevel: "unverified" }
      : {},
  });
  return {
    status: outcome,
    reasons: result.blockers,
    actualChangedFiles: result.actualChangedFiles,
    boundaryViolations: result.boundaryViolations,
    forbiddenPathViolations: result.forbiddenPathViolations,
    assuranceLevel: "unverified",
    event,
    workItem: persisted.data,
    executionCreated: false,
  };
}

export async function runWorkItemCommand(args, options = {}) {
  const io = options.io ?? console;
  const paths = options.paths ?? getControlPaths(options.repositoryRoot ?? process.cwd(), options.controlDir);
  const store = options.workItemStore ?? new WorkItemStore(paths);
  const registryStore = options.executionRegistryStore ?? new ExecutionRegistryStore(paths);
  const [action, ...rest] = args;
  let result;

  switch (action) {
    case "archive": {
      let apply = false;
      const ids = [];
      for (let index = 0; index < rest.length; index += 1) {
        if (rest[index] === "--apply") apply = true;
        else if (rest[index] === "--dry-run") apply = false;
        else if (rest[index] === "--id" && rest[index + 1]) ids.push(rest[++index]);
        else throw new Error(`Unknown work-item archive option: ${rest[index]}`);
      }
      result = await archiveWorkItems(store, paths, { actor: options.actor ?? "controller", apply, ids });
      break;
    }
    case "history":
      if (rest.length === 0) result = await listArchivedWorkItems(paths);
      else if (rest.length === 1) result = await readArchivedWorkItem(paths, rest[0]);
      else throw new Error("work-item history accepts zero or one Work Item ID");
      break;
    case "create": {
      const draftPath = optionValue(rest, "--from");
      if (draftPath.includes("\\")) throw new Error(`Draft path must use forward slashes: ${draftPath}`);
      const resolvedDraftPath = resolveRepositoryPath(paths.repositoryRoot, draftPath);
      const draft = parseDraft(await readFile(resolvedDraftPath, "utf8"));
      result = await createWorkItem(store, draft.data, draft.body);
      break;
    }
    case "validate":
      if (!rest[0]) throw new Error("Work Item ID is required");
      result = await validateStoredWorkItem(store, rest[0]);
      break;
    case "show":
      if (!rest[0]) throw new Error("Work Item ID is required");
      result = await store.read(rest[0]);
      break;
    case "list":
      result = await store.list();
      break;
    case "ready": {
      const [items, registry] = await Promise.all([store.list(), registryStore.read()]);
      result = getReadyWorkItems(items, registry);
      break;
    }
    case "set-status": {
      const [id, ...statusArgs] = rest;
      if (!id) throw new Error("Work Item ID is required");
      result = await updateWorkItemStatus(store, id, statusOptions(statusArgs));
      break;
    }
    case "begin":
      result = await beginMinimalWorkItem({
        store,
        registryStore,
        paths,
        options,
        id: assertSingleId(action, rest),
      });
      break;
    case "finish":
      result = await finishMinimalWorkItem({
        store,
        registryStore,
        paths,
        options,
        id: assertSingleId(action, rest),
      });
      break;
    default:
      throw new Error(`Unknown work-item action: ${action ?? "(missing)"}`);
  }

  const output = Array.isArray(result) ? result.map(printable) : printable(result);
  if (!options.returnOnly) io.log(JSON.stringify(output, null, 2));
  return output;
}

export { parseDraft as parseWorkItemDraft };
