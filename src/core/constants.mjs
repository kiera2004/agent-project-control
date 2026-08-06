export const SCHEMA_VERSION = "0.1";

export const DELIVERY_STATUSES = Object.freeze([
  "planned",
  "ready",
  "in_progress",
  "implemented",
  "integrated",
  "closed",
  "cancelled",
]);

export const ASSURANCE_LEVELS = Object.freeze([
  "unverified",
  "static_checked",
  "unit_tested",
  "integration_tested",
  "e2e_tested",
  "live_validated",
  "production_proven",
]);

export const EXECUTION_STATUSES = Object.freeze([
  "registered",
  "running",
  "evidence_returned",
  "verification_pending",
  "verified",
  "failed",
  "closed",
  "cancelled",
]);

export const EXECUTION_MODES = Object.freeze(["read-only", "write"]);
export const CONTROLLER_DECISIONS = Object.freeze([
  "accepted",
  "rejected",
  "retry_required",
]);
