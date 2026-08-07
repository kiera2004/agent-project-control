import { createHash } from "node:crypto";

import {
  resolveGovernancePolicy,
  resolveGovernancePolicyForWorkItem,
} from "./governance-policy.mjs";

const PROFILE_STRENGTH = Object.freeze({ minimal: 0, standard: 1 });

function deepFreeze(value, seen = new WeakSet()) {
  if (value === null || typeof value !== "object" || seen.has(value)) return value;
  seen.add(value);
  for (const child of Object.values(value)) deepFreeze(child, seen);
  return Object.freeze(value);
}

function canonicalValue(value) {
  if (value === null || typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (Array.isArray(value)) return value.map(canonicalValue);
  if (value && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype) {
    return Object.fromEntries(Object.keys(value).sort().map((key) => {
      if (value[key] === undefined) throw new TypeError(`Cannot hash undefined field: ${key}`);
      return [key, canonicalValue(value[key])];
    }));
  }
  throw new TypeError("Canonical hashing accepts only JSON data");
}

export function canonicalJson(value) {
  return JSON.stringify(canonicalValue(value));
}

export function canonicalSha256(value) {
  return createHash("sha256").update(canonicalJson(value), "utf8").digest("hex");
}

function isoTimestamp(now) {
  const value = typeof now === "function" ? now() : now ?? new Date();
  return (value instanceof Date ? value : new Date(value)).toISOString();
}

export function createExecutionPolicySnapshot({ config = {}, workItem = {}, now } = {}) {
  const selection = resolveGovernancePolicyForWorkItem({ config, workItem });
  const selectedProfile = selection.resolvedProfile;
  const strengthenedForExecution = selectedProfile !== "standard";
  const policy = resolveGovernancePolicy("standard");
  return deepFreeze({
    schemaVersion: "0.1",
    resolverVersion: selection.resolverVersion,
    resolvedAt: isoTimestamp(now),
    inputs: structuredClone(selection.requested),
    resolution: {
      selectedProfile,
      resolvedProfile: policy.profile,
      clampedToMinimum: selection.clampedToMinimum,
      strengthenedForExecution,
      reason: strengthenedForExecution ? "execution_requires_standard" : null,
    },
    policy: {
      schemaVersion: policy.schemaVersion,
      profile: policy.profile,
      profileVersion: policy.profileVersion,
      safetyFloorVersion: policy.safetyFloorVersion,
      dimensions: structuredClone(policy.dimensions),
      safetyFloor: structuredClone(policy.safetyFloor),
      capabilities: structuredClone(policy.capabilities),
    },
    revisions: {
      config: { algorithm: "sha256", digest: canonicalSha256(config) },
      workItem: { algorithm: "sha256", digest: canonicalSha256(workItem) },
    },
  });
}

export function legacyExecutionPolicy(execution) {
  if (execution?.schemaVersion !== "0.1" || execution.policySnapshot !== undefined) {
    throw new Error("Legacy policy interpretation requires an unchanged 0.1 Execution");
  }
  return resolveGovernancePolicy("standard");
}

function assertCapturedPolicy(policy, resolution) {
  if (!policy || typeof policy !== "object" || Array.isArray(policy)) {
    throw new Error("Execution policy snapshot is missing its captured policy");
  }
  for (const field of ["schemaVersion", "profile", "profileVersion", "safetyFloorVersion"]) {
    if (typeof policy[field] !== "string" || policy[field].length === 0) {
      throw new Error(`Execution policy snapshot has invalid ${field}`);
    }
  }
  for (const field of ["dimensions", "safetyFloor", "capabilities"]) {
    if (!policy[field] || typeof policy[field] !== "object" || Array.isArray(policy[field])) {
      throw new Error(`Execution policy snapshot has invalid ${field}`);
    }
  }
  if (Object.values(policy.safetyFloor).some((value) => value !== true)) {
    throw new Error("Execution policy snapshot cannot weaken its captured safety floor");
  }
  if (Object.values(policy.capabilities).some((value) => typeof value !== "boolean")) {
    throw new Error("Execution policy snapshot capabilities must be boolean");
  }
  if (resolution?.resolvedProfile !== policy.profile) {
    throw new Error("Execution policy snapshot resolution is inconsistent");
  }
  if (resolution.strengthenedForExecution) {
    if (
      resolution.selectedProfile !== "minimal"
      || resolution.resolvedProfile !== "standard"
      || resolution.reason !== "execution_requires_standard"
    ) {
      throw new Error("Execution policy snapshot strengthening metadata is inconsistent");
    }
  } else if (resolution.reason !== null) {
    throw new Error("Execution policy snapshot records a reason without strengthening");
  }
  return policy;
}

function callerPolicyValue(callerPolicy) {
  if (
    callerPolicy
    && typeof callerPolicy === "object"
    && !Array.isArray(callerPolicy)
    && callerPolicy.dimensions
    && callerPolicy.capabilities
  ) {
    return callerPolicy;
  }
  return resolveGovernancePolicy(callerPolicy);
}

function capturedPolicyValue(policy) {
  return {
    schemaVersion: policy.schemaVersion,
    profile: policy.profile,
    profileVersion: policy.profileVersion,
    safetyFloorVersion: policy.safetyFloorVersion,
    dimensions: policy.dimensions,
    safetyFloor: policy.safetyFloor,
    capabilities: policy.capabilities,
  };
}

export function policyFromExecution(execution, callerPolicy) {
  let policy;
  if (execution?.schemaVersion === "0.1") {
    policy = legacyExecutionPolicy(execution);
  } else {
    const snapshot = execution?.policySnapshot;
    policy = deepFreeze(structuredClone(assertCapturedPolicy(snapshot?.policy, snapshot?.resolution)));
  }
  if (callerPolicy !== undefined) {
    const requested = capturedPolicyValue(callerPolicyValue(callerPolicy));
    if (canonicalJson(requested) !== canonicalJson(policy)) {
      throw new Error("Caller policy cannot weaken or replace the Execution policy snapshot");
    }
  }
  return policy;
}

export function assertPolicySnapshotUnchanged(before, after) {
  if (before.schemaVersion !== after.schemaVersion) {
    throw new Error("Execution schemaVersion is immutable during lifecycle transitions");
  }
  if (before.schemaVersion === "0.1") {
    if (after.policySnapshot !== undefined) throw new Error("Legacy Execution history cannot be rewritten");
    return after;
  }
  if (canonicalJson(before.policySnapshot) !== canonicalJson(after.policySnapshot)) {
    throw new Error("Execution policySnapshot is immutable during lifecycle transitions");
  }
  return after;
}

export function executionPolicySummary(execution, config = {}) {
  const legacy = execution.schemaVersion === "0.1";
  const policy = policyFromExecution(execution);
  const minimum = config.governance?.minimum ?? "minimal";
  if (!(minimum in PROFILE_STRENGTH)) throw new Error(`Unknown governance minimum: ${String(minimum)}`);
  const belowCurrentMinimum = PROFILE_STRENGTH[policy.profile] < PROFILE_STRENGTH[minimum];
  return deepFreeze({
    profile: policy.profile,
    profileVersion: policy.profileVersion,
    resolverVersion: legacy ? "legacy" : execution.policySnapshot.resolverVersion,
    legacy,
    currentMinimum: minimum,
    belowCurrentMinimum,
  });
}
