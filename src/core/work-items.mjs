import { assertSchema } from "../schema/validator.mjs";

const DEPENDENCY_COMPLETE = new Set(["integrated", "closed"]);
const EXECUTION_ACTIVE = new Set([
  "registered",
  "running",
  "evidence_returned",
  "verification_pending",
  "verified",
]);

export const DELIVERY_TRANSITIONS = Object.freeze({
  planned: Object.freeze(["ready", "cancelled"]),
  ready: Object.freeze(["in_progress", "cancelled"]),
  in_progress: Object.freeze(["implemented", "cancelled"]),
  implemented: Object.freeze(["integrated", "cancelled"]),
  integrated: Object.freeze(["closed", "cancelled"]),
  closed: Object.freeze([]),
  cancelled: Object.freeze([]),
});

export const ASSURANCE_LEVELS = Object.freeze([
  "unverified",
  "static_checked",
  "unit_tested",
  "integration_tested",
  "e2e_tested",
  "live_validated",
  "production_proven",
]);

function itemData(item) {
  return item?.data ?? item;
}

function assertRepositoryPattern(value, field) {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${field} must contain non-empty repository paths`);
  }
  const internal = value.replaceAll("\\", "/");
  if (
    internal !== value
    || internal.startsWith("/")
    || /^[A-Za-z]:/.test(internal)
    || internal.split("/").some((part) => part === "" || part === "." || part === "..")
  ) {
    throw new Error(`${field} contains an unsafe repository path: ${value}`);
  }
  return internal;
}

function assertNarrowContextRefs(contextRefs) {
  for (const reference of contextRefs) {
    const normalized = assertRepositoryPattern(reference, "contextRefs");
    if (["*", "**", "**/*"].includes(normalized)) {
      throw new Error(`contextRefs must not select the entire repository: ${reference}`);
    }
  }
}

function segmentMatches(pattern, value) {
  const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replaceAll("*", "[^/]*");
  return new RegExp(`^${escaped}$`).test(value);
}

export function pathsOverlap(left, right) {
  const a = assertRepositoryPattern(left, "path pattern").split("/");
  const b = assertRepositoryPattern(right, "path pattern").split("/");
  const memo = new Map();
  function overlaps(aIndex, bIndex) {
    const key = `${aIndex}:${bIndex}`;
    if (memo.has(key)) return memo.get(key);
    memo.set(key, false);
    if (aIndex === a.length && bIndex === b.length) return true;
    if (a[aIndex] === "**" && overlaps(aIndex + 1, bIndex)) return true;
    if (b[bIndex] === "**" && overlaps(aIndex, bIndex + 1)) return true;
    if (aIndex === a.length || bIndex === b.length) return false;
    if (a[aIndex] === "**" && overlaps(aIndex, bIndex + 1)) return true;
    if (b[bIndex] === "**" && overlaps(aIndex + 1, bIndex)) return true;
    const leftSegment = a[aIndex];
    const rightSegment = b[bIndex];
    const segmentsOverlap = leftSegment.includes("*") && rightSegment.includes("*")
      ? true
      : leftSegment.includes("*")
        ? segmentMatches(leftSegment, rightSegment)
        : rightSegment.includes("*")
          ? segmentMatches(rightSegment, leftSegment)
          : leftSegment === rightSegment;
    if (segmentsOverlap && overlaps(aIndex + 1, bIndex + 1)) return true;
    return false;
  }
  return overlaps(0, 0);
}

export function findDependencyCycles(items) {
  const byId = new Map(items.map((item) => [itemData(item).id, itemData(item)]));
  const visiting = new Set();
  const visited = new Set();
  const stack = [];
  const cycles = [];

  function visit(id) {
    if (visiting.has(id)) {
      const start = stack.indexOf(id);
      cycles.push([...stack.slice(start), id]);
      return;
    }
    if (visited.has(id) || !byId.has(id)) return;
    visiting.add(id);
    stack.push(id);
    for (const dependency of byId.get(id).dependencies) visit(dependency);
    stack.pop();
    visiting.delete(id);
    visited.add(id);
  }

  for (const id of byId.keys()) visit(id);
  return cycles;
}

export async function validateWorkItem(workItem, existingItems = [], options = {}) {
  await assertSchema("workItem", workItem);
  assertNarrowContextRefs(workItem.contextRefs);
  for (const field of ["allowedPaths", "forbiddenPaths"]) {
    for (const pattern of workItem[field]) assertRepositoryPattern(pattern, field);
  }

  const existing = existingItems.map(itemData);
  if (!options.allowExistingId && existing.some((item) => item.id === workItem.id)) {
    throw new Error(`Duplicate Work Item ID: ${workItem.id}`);
  }
  const knownIds = new Set(existing.map((item) => item.id));
  for (const dependency of workItem.dependencies) {
    if (dependency === workItem.id) throw new Error(`Work Item ${workItem.id} cannot depend on itself`);
    if (!knownIds.has(dependency)) throw new Error(`Unknown dependency ${dependency} for Work Item ${workItem.id}`);
  }

  const graph = options.allowExistingId
    ? existing.map((item) => (item.id === workItem.id ? workItem : item))
    : [...existing, workItem];
  const cycles = findDependencyCycles(graph);
  if (cycles.length > 0) throw new Error(`Circular Work Item dependency: ${cycles[0].join(" -> ")}`);
  return workItem;
}

function activeWriteExecutions(registry) {
  return (registry?.executions ?? []).filter(
    (execution) => execution.mode === "write" && EXECUTION_ACTIVE.has(execution.status),
  );
}

export function findWritePathConflicts(workItem, items, registry) {
  const byId = new Map(items.map((item) => [itemData(item).id, itemData(item)]));
  const conflicts = [];
  for (const execution of activeWriteExecutions(registry)) {
    if (execution.workItemId === workItem.id) continue;
    const activeItem = byId.get(execution.workItemId);
    if (!activeItem) continue;
    const overlappingPaths = [];
    for (const candidatePath of workItem.allowedPaths) {
      for (const activePath of activeItem.allowedPaths) {
        if (pathsOverlap(candidatePath, activePath)) overlappingPaths.push([candidatePath, activePath]);
      }
    }
    if (overlappingPaths.length > 0) {
      conflicts.push({ executionId: execution.executionId, workItemId: activeItem.id, overlappingPaths });
    }
  }
  return conflicts;
}

export function getReadyWorkItems(items, registry = { executions: [] }) {
  const normalized = items.map(itemData);
  const byId = new Map(normalized.map((item) => [item.id, item]));
  return normalized.filter((item) => {
    if (item.deliveryStatus !== "ready" || item.locked) return false;
    if (item.dependencies.some((id) => !DEPENDENCY_COMPLETE.has(byId.get(id)?.deliveryStatus))) return false;
    if (activeWriteExecutions(registry).some((execution) => execution.workItemId === item.id)) return false;
    return findWritePathConflicts(item, normalized, registry).length === 0;
  });
}

export async function createWorkItem(store, workItem, body = "") {
  const existing = await store.list();
  await validateWorkItem(workItem, existing);
  return store.create(workItem, body);
}

export async function validateStoredWorkItem(store, id) {
  const items = await store.list();
  const record = items.find((item) => item.data.id === id);
  if (!record) throw new Error(`Unknown Work Item: ${id}`);
  await validateWorkItem(record.data, items, { allowExistingId: true });
  return record;
}

export function validateWorkItemStatusUpdate(workItem, updates) {
  const requestedDelivery = updates.deliveryStatus;
  const requestedAssurance = updates.assuranceLevel;
  if (requestedDelivery === undefined && requestedAssurance === undefined) {
    throw new Error("At least one of deliveryStatus or assuranceLevel is required");
  }

  if (requestedDelivery !== undefined && requestedDelivery !== workItem.deliveryStatus) {
    const allowed = DELIVERY_TRANSITIONS[workItem.deliveryStatus];
    if (!allowed) throw new Error(`Unknown current delivery status: ${workItem.deliveryStatus}`);
    if (!allowed.includes(requestedDelivery)) {
      const terminal = allowed.length === 0 ? " (terminal)" : "";
      throw new Error(
        `Illegal delivery transition: ${workItem.deliveryStatus} -> ${requestedDelivery}${terminal}`,
      );
    }
  }

  if (requestedAssurance !== undefined) {
    const currentRank = ASSURANCE_LEVELS.indexOf(workItem.assuranceLevel);
    const requestedRank = ASSURANCE_LEVELS.indexOf(requestedAssurance);
    if (requestedRank === -1) throw new Error(`Unknown assurance level: ${requestedAssurance}`);
    if (currentRank === -1) throw new Error(`Unknown current assurance level: ${workItem.assuranceLevel}`);
    if (requestedRank < currentRank) {
      throw new Error(`Assurance level cannot downgrade: ${workItem.assuranceLevel} -> ${requestedAssurance}`);
    }
  }

  return {
    ...workItem,
    ...(requestedDelivery === undefined ? {} : { deliveryStatus: requestedDelivery }),
    ...(requestedAssurance === undefined ? {} : { assuranceLevel: requestedAssurance }),
  };
}

export async function updateWorkItemStatus(store, id, updates) {
  const record = await store.read(id);
  const updated = validateWorkItemStatusUpdate(record.data, updates);
  return store.update(updated, record.body);
}

export function appendWorkItemGovernanceEvent(workItem, event, updates = {}) {
  if (workItem.schemaVersion !== "0.2") {
    throw new Error("Minimal governance events require Work Item schemaVersion 0.2");
  }
  const updated = Object.keys(updates).length === 0
    ? { ...workItem }
    : validateWorkItemStatusUpdate(workItem, updates);
  return {
    ...updated,
    governanceEvents: [
      ...structuredClone(workItem.governanceEvents ?? []),
      structuredClone(event),
    ],
  };
}

export async function appendStoredWorkItemGovernanceEvent(store, id, event, updates = {}) {
  const record = await store.read(id);
  const updated = appendWorkItemGovernanceEvent(record.data, event, updates);
  return store.update(updated, record.body);
}
