import assert from "node:assert/strict";
import test from "node:test";

import { resolveGovernancePolicy } from "../../src/core/governance-policy.mjs";
import {
  assertPolicySnapshotUnchanged,
  canonicalSha256,
  createExecutionPolicySnapshot,
  executionPolicySummary,
  policyFromExecution,
} from "../../src/core/policy-snapshot.mjs";

const NOW = () => new Date("2026-08-07T01:02:03.000Z");

function config(defaultProfile = "minimal", minimum = "minimal") {
  return { schemaVersion: "0.2", governance: { default: defaultProfile, minimum } };
}

function workItem(governanceProfile = undefined) {
  return {
    schemaVersion: "0.2",
    id: "WI-SNAPSHOT-001",
    deliveryStatus: "ready",
    allowedPaths: ["src/**"],
    ...(governanceProfile ? { governanceProfile } : {}),
  };
}

function execution(snapshot, schemaVersion = "0.2") {
  return { schemaVersion, ...(schemaVersion === "0.2" ? { policySnapshot: snapshot } : {}) };
}

test("canonical SHA-256 is key-order independent and content-sensitive", () => {
  assert.equal(canonicalSha256({ b: 2, a: [1, true] }), canonicalSha256({ a: [1, true], b: 2 }));
  assert.notEqual(canonicalSha256({ value: 1 }), canonicalSha256({ value: 2 }));
  assert.match(canonicalSha256({ value: 1 }), /^[0-9a-f]{64}$/u);
});

test("Execution snapshot records full resolution and explicitly strengthens Minimal", () => {
  const projectConfig = config();
  const item = workItem("minimal");
  const snapshot = createExecutionPolicySnapshot({ config: projectConfig, workItem: item, now: NOW });

  assert.equal(snapshot.resolvedAt, NOW().toISOString());
  assert.equal(snapshot.inputs.projectDefault, "minimal");
  assert.equal(snapshot.inputs.projectMinimum, "minimal");
  assert.equal(snapshot.inputs.workItemOverride, "minimal");
  assert.deepEqual(snapshot.resolution, {
    selectedProfile: "minimal",
    resolvedProfile: "standard",
    clampedToMinimum: false,
    strengthenedForExecution: true,
    reason: "execution_requires_standard",
  });
  assert.equal(snapshot.policy.profile, "standard");
  assert.deepEqual(snapshot.policy.dimensions, resolveGovernancePolicy("standard").dimensions);
  assert.deepEqual(snapshot.policy.safetyFloor, resolveGovernancePolicy("standard").safetyFloor);
  assert.deepEqual(snapshot.policy.capabilities, resolveGovernancePolicy("standard").capabilities);
  assert.equal(snapshot.revisions.config.digest, canonicalSha256(projectConfig));
  assert.equal(snapshot.revisions.workItem.digest, canonicalSha256(item));
  assert.equal(Object.isFrozen(snapshot), true);
  assert.equal(Object.isFrozen(snapshot.policy.dimensions), true);
});

test("legacy 0.1 is interpreted as Standard without rewriting", () => {
  const legacy = { schemaVersion: "0.1", executionId: "EXE-LEGACY-001" };
  const before = structuredClone(legacy);
  assert.equal(policyFromExecution(legacy), resolveGovernancePolicy("standard"));
  assert.deepEqual(executionPolicySummary(legacy, config("minimal", "minimal")), {
    profile: "standard",
    profileVersion: "0.1.1",
    resolverVersion: "legacy",
    legacy: true,
    currentMinimum: "minimal",
    belowCurrentMinimum: false,
  });
  assert.deepEqual(legacy, before);
});

test("snapshot policy cannot be replaced or weakened by a caller", () => {
  const snapshot = createExecutionPolicySnapshot({ config: config(), workItem: workItem(), now: NOW });
  const current = execution(snapshot);
  assert.deepEqual(policyFromExecution(current), snapshot.policy);
  assert.throws(() => policyFromExecution(current, "minimal"), /cannot weaken or replace/u);

  const changed = structuredClone(current);
  changed.policySnapshot.resolvedAt = "2026-08-07T01:02:04.000Z";
  assert.throws(() => assertPolicySnapshotUnchanged(current, changed), /immutable/u);
  assertPolicySnapshotUnchanged(current, structuredClone(current));
});

test("historical snapshot policy remains authoritative after current policy semantics change", () => {
  const snapshot = structuredClone(createExecutionPolicySnapshot({ config: config(), workItem: workItem(), now: NOW }));
  snapshot.policy.profileVersion = "0.1.0-historical";
  snapshot.policy.capabilities.passingTestsRequired = false;
  const historical = execution(snapshot);

  const captured = policyFromExecution(historical);
  assert.equal(captured.profileVersion, "0.1.0-historical");
  assert.equal(captured.capabilities.passingTestsRequired, false);
  assert.equal(Object.isFrozen(captured), true);
  assert.equal(Object.isFrozen(captured.capabilities), true);
  assert.throws(() => { captured.capabilities.passingTestsRequired = true; }, /read only/u);

  assert.throws(() => policyFromExecution(historical, "standard"), /cannot weaken or replace/u);
  assert.deepEqual(policyFromExecution(historical, structuredClone(captured)), captured);
});

test("current minimum drift is monotonic and lowering does not weaken a snapshot", () => {
  const minimal = resolveGovernancePolicy("minimal");
  const snapshot = structuredClone(createExecutionPolicySnapshot({ config: config(), workItem: workItem(), now: NOW }));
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
  const historical = execution(snapshot);
  assert.equal(executionPolicySummary(historical, config("standard", "standard")).belowCurrentMinimum, true);
  assert.equal(executionPolicySummary(historical, config("minimal", "minimal")).belowCurrentMinimum, false);
  assert.equal(policyFromExecution(historical).profile, "minimal");
});
