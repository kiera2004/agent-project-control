import { DELIVERY_STATUSES, EXECUTION_STATUSES } from "./constants.mjs";

export const WORK_ITEM_TRANSITIONS = Object.freeze({
  planned: Object.freeze(["ready", "cancelled"]),
  ready: Object.freeze(["in_progress", "cancelled"]),
  in_progress: Object.freeze(["implemented", "ready", "cancelled"]),
  implemented: Object.freeze(["integrated", "in_progress", "cancelled"]),
  integrated: Object.freeze(["closed", "implemented", "cancelled"]),
  closed: Object.freeze([]),
  cancelled: Object.freeze([]),
});

export const EXECUTION_TRANSITIONS = Object.freeze({
  registered: Object.freeze(["running", "cancelled"]),
  running: Object.freeze(["evidence_returned", "failed", "cancelled"]),
  evidence_returned: Object.freeze(["verification_pending", "failed"]),
  verification_pending: Object.freeze(["verified", "failed"]),
  verified: Object.freeze(["closed"]),
  failed: Object.freeze(["closed"]),
  closed: Object.freeze([]),
  cancelled: Object.freeze([]),
});

function assertKnownStatus(status, statuses, kind) {
  if (!statuses.includes(status)) {
    throw new TypeError(`Unknown ${kind} status: ${String(status)}`);
  }
}

export function canTransitionWorkItem(from, to) {
  assertKnownStatus(from, DELIVERY_STATUSES, "work item");
  assertKnownStatus(to, DELIVERY_STATUSES, "work item");
  return WORK_ITEM_TRANSITIONS[from].includes(to);
}

export function canTransitionExecution(from, to) {
  assertKnownStatus(from, EXECUTION_STATUSES, "execution");
  assertKnownStatus(to, EXECUTION_STATUSES, "execution");
  return EXECUTION_TRANSITIONS[from].includes(to);
}

export function assertWorkItemTransition(from, to) {
  if (!canTransitionWorkItem(from, to)) {
    throw new Error(`Illegal work item transition: ${from} -> ${to}`);
  }
}

export function assertExecutionTransition(from, to) {
  if (!canTransitionExecution(from, to)) {
    throw new Error(`Illegal execution transition: ${from} -> ${to}`);
  }
}

export function validateTransitionHistory(transitions, kind) {
  const canTransition =
    kind === "execution"
      ? canTransitionExecution
      : kind === "work-item"
        ? canTransitionWorkItem
        : null;
  if (!canTransition) throw new TypeError(`Unknown lifecycle kind: ${kind}`);
  for (const [index, transition] of transitions.entries()) {
    if (!canTransition(transition.from, transition.to)) return false;
    if (index > 0 && transitions[index - 1].to !== transition.from) return false;
  }
  return true;
}
