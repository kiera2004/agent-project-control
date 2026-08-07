import assert from "node:assert/strict";
import test from "node:test";

import { resolveGovernancePolicy } from "../../src/core/governance-policy.mjs";
import {
  beginMinimalFlow,
  evaluateMinimalEligibility,
  finishMinimalFlow,
} from "../../src/core/minimal-flow.mjs";

const policy = resolveGovernancePolicy("minimal");

function item(overrides = {}) {
  return {
    id: "WI-MIN-001",
    deliveryStatus: "ready",
    dependencies: [],
    contextRefs: ["src/feature.mjs"],
    allowedPaths: ["src/**"],
    forbiddenPaths: ["src/secrets/**"],
    ...overrides,
  };
}

function repository(overrides = {}) {
  return {
    branch: "codex/minimal",
    head: "abc123",
    dirty: false,
    ...overrides,
  };
}

function begin(overrides = {}) {
  return beginMinimalFlow({
    policy,
    workItem: item(),
    repositoryFacts: repository(),
    ...overrides,
  });
}

test("begin records an immutable current-branch baseline and creates no Execution", () => {
  const workItem = item();
  const repositoryFacts = repository();
  const workItemBefore = structuredClone(workItem);
  const repositoryBefore = structuredClone(repositoryFacts);
  const result = beginMinimalFlow({ policy, workItem, repositoryFacts });

  assert.equal(result.started, true);
  assert.equal(result.executionCreated, false);
  assert.deepEqual(result.baseline, {
    branch: "codex/minimal",
    head: "abc123",
    dirty: false,
    attributable: true,
  });
  assert.deepEqual(result.policyResolution, {
    profile: "minimal",
    profileVersion: policy.profileVersion,
    resolverVersion: policy.resolverVersion,
    safetyFloorVersion: policy.safetyFloorVersion,
  });
  assert.deepEqual(workItem, workItemBefore);
  assert.deepEqual(repositoryFacts, repositoryBefore);
  assert.equal(Object.isFrozen(result), true);
  assert.equal(Object.isFrozen(result.baseline), true);
});

test("eligibility explicitly escalates active writers, dependencies, conflicts, and high-risk paths", () => {
  const cases = [
    {
      name: "active writer",
      input: { activeWriters: [{ workItemId: "WI-OTHER-001" }] },
      reason: "active_writer",
    },
    {
      name: "dependency chain",
      input: { workItem: item({ dependencies: ["WI-BASE-001"] }) },
      reason: "dependencies_require_coordination",
    },
    {
      name: "path conflict",
      input: { pathConflicts: [{ path: "src/feature.mjs" }] },
      reason: "path_conflict",
    },
    {
      name: "high-risk authentication path",
      input: { workItem: item({ allowedPaths: ["src/auth/**"] }) },
      reason: "high_risk_path",
    },
    {
      name: "explicitly classified high-risk path",
      input: { highRiskPaths: ["custom/critical.txt"] },
      reason: "high_risk_path",
    },
  ];

  for (const scenario of cases) {
    const result = begin(scenario.input);
    assert.equal(result.started, false, scenario.name);
    assert.equal(result.action, "escalate_standard", scenario.name);
    assert.equal(result.requiredPolicy, "standard", scenario.name);
    assert.ok(result.escalationReasons.includes(scenario.reason), scenario.name);
  }
});

test("multiple Agents, writers, and proposed parallel writes require Standard", () => {
  const result = evaluateMinimalEligibility({
    policy,
    workItem: item(),
    repositoryFacts: repository(),
    agentCount: 2,
    writerCount: 2,
    proposedParallelWrite: true,
  });
  assert.equal(result.action, "escalate_standard");
  assert.deepEqual(result.escalationReasons, ["multiple_agents", "multiple_writers", "parallel_write"]);
});

test("an unattributable dirty baseline stops without changing files", () => {
  const repositoryFacts = repository({ dirty: true });
  const result = begin({ repositoryFacts });
  assert.equal(result.started, false);
  assert.equal(result.action, "stop");
  assert.equal(result.requiredPolicy, null);
  assert.deepEqual(result.stopReasons, ["unattributable_dirty_baseline"]);
  assert.equal(repositoryFacts.dirty, true);

  const attributable = begin({ repositoryFacts, dirtyBaselineAttributable: true });
  assert.equal(attributable.started, true);
  assert.equal(attributable.baseline.attributable, true);
});

test("finish exposes normalized changes and final dirty state while enforcing boundaries", () => {
  const started = begin();
  const workItem = item();
  const repositoryFacts = repository({ head: "def456", dirty: true });
  const changedFiles = ["src\\feature.mjs", "outside.txt", "src/secrets/key.txt"];
  const workItemBefore = structuredClone(workItem);
  const repositoryBefore = structuredClone(repositoryFacts);
  const changedBefore = structuredClone(changedFiles);
  const result = finishMinimalFlow({
    policy,
    workItem,
    baseline: started.baseline,
    repositoryFacts,
    changedFiles,
  });

  assert.equal(result.finished, false);
  assert.equal(result.statusAdvanceAllowed, false);
  assert.deepEqual(result.actualChangedFiles, ["outside.txt", "src/feature.mjs", "src/secrets/key.txt"]);
  assert.deepEqual(result.boundaryViolations, ["outside.txt"]);
  assert.deepEqual(result.forbiddenPathViolations, ["src/secrets/key.txt"]);
  assert.deepEqual(result.finalRepositoryState, {
    branch: "codex/minimal",
    head: "def456",
    dirty: true,
  });
  assert.ok(result.blockers.includes("boundary_violation"));
  assert.ok(result.blockers.includes("forbidden_path_violation"));
  assert.deepEqual(workItem, workItemBefore);
  assert.deepEqual(repositoryFacts, repositoryBefore);
  assert.deepEqual(changedFiles, changedBefore);
  assert.equal(Object.isFrozen(result.finalRepositoryState), true);
});

test("assurance is capped strictly to recorded passing checks", () => {
  const started = begin();
  const base = {
    policy,
    workItem: item(),
    baseline: started.baseline,
    repositoryFacts: repository({ dirty: true }),
    changedFiles: ["src/feature.mjs"],
  };

  const noEvidence = finishMinimalFlow({
    ...base,
    requestedAssuranceLevel: "unit_tested",
  });
  assert.equal(noEvidence.assurance.maximumSupported, "unverified");
  assert.equal(noEvidence.assurance.resolved, "unverified");
  assert.equal(noEvidence.assurance.capped, true);
  assert.equal(noEvidence.finished, true);

  const unitEvidence = finishMinimalFlow({
    ...base,
    checks: [{ name: "unit", assuranceLevel: "unit_tested", passed: true }],
    requestedAssuranceLevel: "unit_tested",
  });
  assert.equal(unitEvidence.finished, true);
  assert.equal(unitEvidence.assurance.maximumSupported, "unit_tested");
  assert.equal(unitEvidence.assurance.resolved, "unit_tested");
  assert.equal(unitEvidence.assurance.capped, false);

  const failedIntegration = finishMinimalFlow({
    ...base,
    checks: [{ name: "integration", assuranceLevel: "integration_tested", status: "failed" }],
  });
  assert.equal(failedIntegration.assurance.maximumSupported, "unverified");
  assert.ok(failedIntegration.blockers.includes("failed_check"));
});

test("flow consumes policy capabilities rather than accepting Standard by profile name", () => {
  assert.throws(
    () => beginMinimalFlow({
      policy: resolveGovernancePolicy("standard"),
      workItem: item(),
      repositoryFacts: repository(),
    }),
    /does not permit the Minimal/u,
  );
});
