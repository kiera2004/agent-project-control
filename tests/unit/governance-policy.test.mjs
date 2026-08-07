import assert from "node:assert/strict";
import test from "node:test";

import {
  isResolvedGovernancePolicy,
  resolveGovernancePolicy,
  resolveGovernancePolicyForWorkItem,
  resolveGovernancePolicySelection,
} from "../../src/core/governance-policy.mjs";

const DIMENSIONS = [
  "planning",
  "context",
  "workItemAuthoring",
  "executionCheckpoints",
  "isolation",
  "evidence",
  "decision",
  "reporting",
  "concurrency",
];

function assertDeeplyFrozen(value, seen = new WeakSet()) {
  if (value === null || typeof value !== "object" || seen.has(value)) return;
  seen.add(value);
  assert.equal(Object.isFrozen(value), true);
  for (const child of Object.values(value)) assertDeeplyFrozen(child, seen);
}

test("projects without profile settings resolve to immutable Standard v0.1.1", () => {
  const implicit = resolveGovernancePolicy();
  const emptySettings = resolveGovernancePolicy({});
  const explicit = resolveGovernancePolicy({ profile: "standard" });

  assert.equal(implicit, emptySettings);
  assert.equal(implicit, explicit);
  assert.equal(implicit.profile, "standard");
  assert.equal(implicit.profileVersion, "0.1.1");
  assert.equal(isResolvedGovernancePolicy(implicit), true);
  assert.deepEqual(Object.keys(implicit.dimensions), DIMENSIONS);
  assertDeeplyFrozen(implicit);
  assert.throws(() => {
    implicit.capabilities.writeIsolationRequired = false;
  }, TypeError);
  assert.equal(implicit.capabilities.writeIsolationRequired, true);
});

test("Standard policy captures the RFC safety floor and full v0.1.1 loop", () => {
  const policy = resolveGovernancePolicy("standard");
  assert.ok(Object.values(policy.safetyFloor).every((requirement) => requirement === true));
  assert.deepEqual(policy.capabilities, {
    executionRegistrationRequired: true,
    explicitExecutionStartRequired: true,
    readOnlyBaselineRequired: true,
    readOnlyIsolationForbidden: true,
    writeIsolationRequired: true,
    concurrencyLimitEnforced: true,
    oneActiveExecutionPerWorkItem: true,
    writePathConflictsEnforced: true,
    completeEvidenceRequired: true,
    commitExistenceRequired: true,
    baseCommitRelationshipRequired: true,
    writeWorktreeRequired: true,
    cleanWriteWorktreeRequired: true,
    boundariesRequired: true,
    forbiddenPathsRequired: true,
    registeredTestEvidenceRequired: true,
    allRequiredTestsRequired: true,
    passingTestsRequired: true,
    readOnlyChangesForbidden: true,
    changedFileClaimsMustMatch: true,
    controllerDecisionRequired: true,
    retryCreatesNewExecution: true,
  });
});

test("Minimal resolves to a deeply immutable genuinely reduced policy", () => {
  const policy = resolveGovernancePolicy("minimal");
  assert.equal(policy.profile, "minimal");
  assert.equal(policy.dimensions.executionCheckpoints, "basic_work_item_begin_finish");
  assert.equal(policy.dimensions.isolation, "current_branch_attributable_baseline");
  assert.equal(policy.capabilities.executionRegistrationRequired, false);
  assert.equal(policy.capabilities.writeIsolationRequired, false);
  assert.equal(policy.capabilities.completeEvidenceRequired, false);
  assert.equal(policy.capabilities.controllerDecisionRequired, false);
  assert.equal(policy.capabilities.singleWriterRequired, true);
  assert.equal(policy.capabilities.boundariesRequired, true);
  assert.equal(isResolvedGovernancePolicy(policy), true);
  assert.equal(resolveGovernancePolicy(policy), policy);
  assertDeeplyFrozen(policy);
  assert.throws(() => {
    policy.eligibility.highRiskPathPatterns.push("unsafe/**");
  }, TypeError);
});

test("unknown and unsupported profiles fail explicitly", () => {
  assert.throws(() => resolveGovernancePolicy({ profile: "enterprise" }), /enterprise.*not supported/u);
  assert.throws(() => resolveGovernancePolicy("custom"), /Unknown governance profile: custom/u);
});

test("callers cannot override Standard capabilities", () => {
  assert.throws(
    () => resolveGovernancePolicy({
      profile: "standard",
      capabilities: { writeIsolationRequired: false },
    }),
    /capability overrides are not supported/u,
  );
  assert.throws(
    () => resolveGovernancePolicy({ profile: "standard", minimum: "minimal" }),
    /capability overrides are not supported/u,
  );
});

test("project default then Work Item override are clamped by the project minimum", () => {
  const inherited = resolveGovernancePolicySelection({
    projectDefault: "minimal",
    projectMinimum: "minimal",
  });
  assert.equal(inherited.resolvedProfile, "minimal");
  assert.equal(inherited.clampedToMinimum, false);

  const strengthened = resolveGovernancePolicySelection({
    projectDefault: "minimal",
    projectMinimum: "minimal",
    workItemOverride: "standard",
  });
  assert.equal(strengthened.requested.effectiveProfile, "standard");
  assert.equal(strengthened.resolvedProfile, "standard");
  assert.equal(strengthened.clampedToMinimum, false);

  const clamped = resolveGovernancePolicySelection({
    projectDefault: "standard",
    projectMinimum: "standard",
    workItemOverride: "minimal",
  });
  assert.deepEqual(clamped.requested, {
    projectDefault: "standard",
    projectMinimum: "standard",
    workItemOverride: "minimal",
    effectiveProfile: "minimal",
  });
  assert.equal(clamped.resolvedProfile, "standard");
  assert.equal(clamped.clampedToMinimum, true);
  assert.equal(clamped.policy.profile, "standard");
  assertDeeplyFrozen(clamped);
});

test("0.1 inputs resolve to Standard metadata without mutation", () => {
  const config = { schemaVersion: "0.1", project: { name: "legacy" } };
  const workItem = { schemaVersion: "0.1", id: "WI-LEGACY-001" };
  const before = structuredClone({ config, workItem });

  const resolution = resolveGovernancePolicyForWorkItem({ config, workItem });

  assert.equal(resolution.resolvedProfile, "standard");
  assert.deepEqual(resolution.requested, {
    projectDefault: "standard",
    projectMinimum: "minimal",
    workItemOverride: null,
    effectiveProfile: "standard",
  });
  assert.equal(resolution.safetyFloorVersion, resolution.policy.safetyFloorVersion);
  assert.deepEqual({ config, workItem }, before);
  assertDeeplyFrozen(resolution);
});

test("0.2 config and Work Item fields resolve centrally without mutating inputs", () => {
  const config = { schemaVersion: "0.2", governance: { default: "minimal", minimum: "minimal" } };
  const workItem = { schemaVersion: "0.2", governanceProfile: "standard" };
  const before = structuredClone({ config, workItem });

  const resolution = resolveGovernancePolicyForWorkItem({ config, workItem });

  assert.equal(resolution.resolvedProfile, "standard");
  assert.equal(resolution.requested.workItemOverride, "standard");
  assert.deepEqual({ config, workItem }, before);
});
