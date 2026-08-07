import assert from "node:assert/strict";
import test from "node:test";

import {
  isResolvedGovernancePolicy,
  resolveGovernancePolicy,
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
