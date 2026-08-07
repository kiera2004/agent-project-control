import { evaluateBoundaries, normalizeRepositoryPath, pathAllowed } from "./boundary.mjs";
import { ASSURANCE_LEVELS } from "./work-items.mjs";
import { isResolvedGovernancePolicy } from "./governance-policy.mjs";

const ELIGIBILITY_CAPABILITIES = Object.freeze([
  "beginFinishCheckpointsRequired",
  "baselineFactsRequired",
  "singleAgentRequired",
  "singleWriterRequired",
  "activeWriterRequiresStandard",
  "dependenciesRequireStandard",
  "pathConflictsRequireStandard",
  "highRiskPathsRequireStandard",
  "attributableDirtyBaselineRequired",
]);

function immutable(value, seen = new WeakSet()) {
  if (value === null || typeof value !== "object" || seen.has(value)) return value;
  seen.add(value);
  for (const child of Object.values(value)) immutable(child, seen);
  return Object.freeze(value);
}

function assertMinimalFlowPolicy(policy) {
  if (!isResolvedGovernancePolicy(policy)) {
    throw new TypeError("Minimal flow requires a resolved governance policy");
  }
  const missing = ELIGIBILITY_CAPABILITIES.filter((name) => policy.capabilities[name] !== true);
  if (missing.length > 0 || policy.capabilities.executionRegistrationRequired !== false) {
    throw new Error("Resolved policy does not permit the Minimal begin/finish flow");
  }
  return policy;
}

function nonNegativeInteger(value, name, fallback) {
  const resolved = value ?? fallback;
  if (!Number.isInteger(resolved) || resolved < 0) {
    throw new TypeError(`${name} must be a non-negative integer`);
  }
  return resolved;
}

function assertWorkItem(workItem) {
  if (!workItem || typeof workItem !== "object" || Array.isArray(workItem)) {
    throw new TypeError("workItem is required");
  }
  if (typeof workItem.id !== "string" || workItem.id.length === 0) {
    throw new TypeError("workItem.id is required");
  }
  if (typeof workItem.deliveryStatus !== "string" || workItem.deliveryStatus.length === 0) {
    throw new TypeError("workItem.deliveryStatus is required");
  }
  for (const field of ["dependencies", "contextRefs", "allowedPaths", "forbiddenPaths"]) {
    if (!Array.isArray(workItem[field] ?? [])) throw new TypeError(`workItem.${field} must be an array`);
  }
  return workItem;
}

function repositoryBaseline(repositoryFacts, dirtyBaselineAttributable) {
  if (!repositoryFacts || typeof repositoryFacts !== "object" || Array.isArray(repositoryFacts)) {
    throw new TypeError("repositoryFacts are required");
  }
  if (typeof repositoryFacts.head !== "string" || repositoryFacts.head.length === 0) {
    throw new TypeError("repositoryFacts.head is required");
  }
  if (repositoryFacts.branch !== null && (typeof repositoryFacts.branch !== "string" || repositoryFacts.branch.length === 0)) {
    throw new TypeError("repositoryFacts.branch must be a branch name or null");
  }
  if (typeof repositoryFacts.dirty !== "boolean") {
    throw new TypeError("repositoryFacts.dirty must be a boolean");
  }
  return {
    branch: repositoryFacts.branch,
    head: repositoryFacts.head,
    dirty: repositoryFacts.dirty,
    attributable: !repositoryFacts.dirty || dirtyBaselineAttributable === true,
  };
}

function highRiskPaths(workItem, policy, declaredHighRiskPaths) {
  const candidates = [
    ...(workItem.allowedPaths ?? []),
    ...(workItem.contextRefs ?? []),
  ];
  const detected = candidates.filter((candidate) =>
    policy.eligibility.highRiskPathPatterns.some((pattern) => pathAllowed(candidate, [pattern])));
  const declared = declaredHighRiskPaths.map(normalizeRepositoryPath);
  return [...new Set([...detected, ...declared])].sort((left, right) => left.localeCompare(right));
}

export function evaluateMinimalEligibility({
  policy,
  workItem,
  repositoryFacts,
  agentCount = 1,
  writerCount = 1,
  activeWriters = [],
  proposedParallelWrite = false,
  pathConflicts = [],
  highRiskPaths: declaredHighRiskPaths = [],
  dirtyBaselineAttributable = false,
} = {}) {
  assertMinimalFlowPolicy(policy);
  assertWorkItem(workItem);
  const baseline = repositoryBaseline(repositoryFacts, dirtyBaselineAttributable);
  const agents = nonNegativeInteger(agentCount, "agentCount", 1);
  const writers = nonNegativeInteger(writerCount, "writerCount", 1);
  if (!Array.isArray(activeWriters) || !Array.isArray(pathConflicts) || !Array.isArray(declaredHighRiskPaths)) {
    throw new TypeError("Eligibility collections must be arrays");
  }

  const escalationReasons = [];
  if (policy.capabilities.singleAgentRequired && agents > policy.eligibility.maximumAgents) {
    escalationReasons.push("multiple_agents");
  }
  if (policy.capabilities.singleWriterRequired && writers > policy.eligibility.maximumWriters) {
    escalationReasons.push("multiple_writers");
  }
  if (policy.capabilities.activeWriterRequiresStandard && activeWriters.length > 0) {
    escalationReasons.push("active_writer");
  }
  if (policy.capabilities.singleWriterRequired && proposedParallelWrite) {
    escalationReasons.push("parallel_write");
  }
  if (policy.capabilities.dependenciesRequireStandard && (workItem.dependencies?.length ?? 0) > 0) {
    escalationReasons.push("dependencies_require_coordination");
  }
  if (policy.capabilities.pathConflictsRequireStandard && pathConflicts.length > 0) {
    escalationReasons.push("path_conflict");
  }
  const riskyPaths = policy.capabilities.highRiskPathsRequireStandard
    ? highRiskPaths(workItem, policy, declaredHighRiskPaths)
    : [];
  if (riskyPaths.length > 0) escalationReasons.push("high_risk_path");

  const stopReasons = [];
  if (baseline.branch === null) stopReasons.push("detached_head");
  if (policy.capabilities.attributableDirtyBaselineRequired && baseline.dirty && !baseline.attributable) {
    stopReasons.push("unattributable_dirty_baseline");
  }

  const eligible = escalationReasons.length === 0 && stopReasons.length === 0;
  return immutable({
    eligible,
    action: eligible ? "proceed_minimal" : stopReasons.length > 0 ? "stop" : "escalate_standard",
    requiredPolicy: eligible ? "minimal" : stopReasons.length > 0 ? null : "standard",
    escalationReasons,
    stopReasons,
    details: {
      activeWriters: structuredClone(activeWriters),
      pathConflicts: structuredClone(pathConflicts),
      highRiskPaths: riskyPaths,
    },
    baseline,
  });
}

export function beginMinimalFlow(input = {}) {
  const eligibility = evaluateMinimalEligibility(input);
  if (!eligibility.eligible) {
    return immutable({
      phase: "begin",
      started: false,
      ...structuredClone(eligibility),
    });
  }
  const { policy, workItem } = input;
  return immutable({
    phase: "begin",
    started: true,
    action: "begin_minimal",
    workItemId: workItem.id,
    startingStatus: workItem.deliveryStatus,
    policyResolution: {
      profile: policy.profile,
      profileVersion: policy.profileVersion,
      resolverVersion: policy.resolverVersion,
      safetyFloorVersion: policy.safetyFloorVersion,
    },
    baseline: structuredClone(eligibility.baseline),
    executionCreated: false,
  });
}

export function minimalPolicyRecord(selection) {
  if (!selection || typeof selection !== "object" || !isResolvedGovernancePolicy(selection.policy)) {
    throw new TypeError("A resolved governance policy selection is required");
  }
  return immutable({
    profile: selection.policy.profile,
    profileVersion: selection.policy.profileVersion,
    resolverVersion: selection.resolverVersion,
    safetyFloorVersion: selection.safetyFloorVersion,
    projectDefault: selection.requested.projectDefault,
    projectMinimum: selection.requested.projectMinimum,
    workItemOverride: selection.requested.workItemOverride,
    clampedToMinimum: selection.clampedToMinimum,
  });
}

export function createMinimalGovernanceEvent({
  phase,
  outcome,
  recordedAt,
  policy,
  reasons = [],
  baseline,
  repositoryState = null,
  actualChangedFiles = [],
  boundaryViolations = [],
  forbiddenPathViolations = [],
} = {}) {
  if (!new Set(["begin", "finish"]).has(phase)) throw new Error(`Unknown Minimal event phase: ${phase}`);
  if (!new Set(["started", "finished", "upgrade_required", "stop_required"]).has(outcome)) {
    throw new Error(`Unknown Minimal event outcome: ${outcome}`);
  }
  if (typeof recordedAt !== "string" || Number.isNaN(Date.parse(recordedAt))) {
    throw new TypeError("Minimal event recordedAt must be an ISO-8601 timestamp");
  }
  if (!policy || typeof policy !== "object") throw new TypeError("Minimal event policy is required");
  if (!baseline || typeof baseline !== "object") throw new TypeError("Minimal event baseline is required");
  return immutable({
    eventVersion: "0.1",
    phase,
    outcome,
    recordedAt,
    policy: structuredClone(policy),
    reasons: [...reasons],
    baseline: structuredClone(baseline),
    repositoryState: repositoryState === null ? null : structuredClone(repositoryState),
    actualChangedFiles: [...actualChangedFiles],
    boundaryViolations: [...boundaryViolations],
    forbiddenPathViolations: [...forbiddenPathViolations],
    assuranceLevel: "unverified",
  });
}

export function latestMinimalStartEvent(workItem) {
  assertWorkItem(workItem);
  return structuredClone(
    [...(workItem.governanceEvents ?? [])].reverse().find(
      (event) => event.phase === "begin" && event.outcome === "started",
    ) ?? null,
  );
}

function recordedAssurance(checks) {
  if (!Array.isArray(checks)) throw new TypeError("checks must be an array");
  let maximumIndex = 0;
  const normalized = checks.map((check) => {
    if (!check || typeof check !== "object" || Array.isArray(check)) {
      throw new TypeError("Each check must be an object");
    }
    const assuranceLevel = check.assuranceLevel ?? check.level;
    const levelIndex = ASSURANCE_LEVELS.indexOf(assuranceLevel);
    if (levelIndex <= 0) throw new Error(`Unknown verification assurance level: ${String(assuranceLevel)}`);
    const passed = typeof check.passed === "boolean" ? check.passed : check.status === "passed";
    if (passed) maximumIndex = Math.max(maximumIndex, levelIndex);
    return { ...structuredClone(check), assuranceLevel, passed };
  });
  return { checks: normalized, maximum: ASSURANCE_LEVELS[maximumIndex] };
}

export function finishMinimalFlow({
  policy,
  workItem,
  baseline,
  repositoryFacts,
  changedFiles,
  checks = [],
  requestedAssuranceLevel = "unverified",
} = {}) {
  assertMinimalFlowPolicy(policy);
  assertWorkItem(workItem);
  if (!baseline || typeof baseline !== "object" || Array.isArray(baseline)) {
    throw new TypeError("baseline is required");
  }
  if (!Array.isArray(changedFiles)) throw new TypeError("changedFiles must be an array");
  const finalFacts = repositoryBaseline(repositoryFacts, true);
  const boundaries = evaluateBoundaries({
    changedFiles,
    allowedPaths: workItem.allowedPaths ?? [],
    forbiddenPaths: workItem.forbiddenPaths ?? [],
  });
  const verification = recordedAssurance(checks);
  const requestedIndex = ASSURANCE_LEVELS.indexOf(requestedAssuranceLevel);
  if (requestedIndex === -1) throw new Error(`Unknown requested assurance level: ${requestedAssuranceLevel}`);
  const maximumIndex = ASSURANCE_LEVELS.indexOf(verification.maximum);
  const resolvedAssuranceLevel = ASSURANCE_LEVELS[Math.min(requestedIndex, maximumIndex)];

  const blockers = [];
  if (baseline.attributable !== true) blockers.push("unattributable_baseline");
  if (finalFacts.branch !== baseline.branch) blockers.push("branch_changed");
  if (boundaries.boundaryViolations.length > 0) blockers.push("boundary_violation");
  if (boundaries.forbiddenPathViolations.length > 0) blockers.push("forbidden_path_violation");
  if (verification.checks.some((check) => !check.passed)) blockers.push("failed_check");

  return immutable({
    phase: "finish",
    finished: blockers.length === 0,
    action: blockers.length === 0 ? "advance_status" : "stop",
    statusAdvanceAllowed: blockers.length === 0,
    blockers,
    baseline: structuredClone(baseline),
    finalRepositoryState: {
      branch: finalFacts.branch,
      head: finalFacts.head,
      dirty: finalFacts.dirty,
    },
    actualChangedFiles: boundaries.actualChangedFiles,
    boundaryViolations: boundaries.boundaryViolations,
    forbiddenPathViolations: boundaries.forbiddenPathViolations,
    verification: verification.checks,
    assurance: {
      requested: requestedAssuranceLevel,
      maximumSupported: verification.maximum,
      resolved: resolvedAssuranceLevel,
      capped: requestedIndex > maximumIndex,
    },
  });
}
