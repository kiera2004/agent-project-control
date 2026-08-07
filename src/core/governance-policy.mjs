const STANDARD_PROFILE = "standard";

function deepFreeze(value, seen = new WeakSet()) {
  if (value === null || typeof value !== "object" || seen.has(value)) return value;
  seen.add(value);
  for (const child of Object.values(value)) deepFreeze(child, seen);
  return Object.freeze(value);
}

const STANDARD_POLICY = deepFreeze({
  schemaVersion: "0.1",
  resolverVersion: "0.1.0",
  profile: STANDARD_PROFILE,
  profileVersion: "0.1.1",
  safetyFloorVersion: "0.1.0",
  dimensions: {
    planning: "v0.1.1_control_plane_views",
    context: "v0.1.1_context_refs",
    workItemAuthoring: "canonical_work_item",
    executionCheckpoints: "explicit_execution_lifecycle",
    isolation: "dedicated_branch_worktree_base_commit",
    evidence: "complete_machine_facts_and_executor_report",
    decision: "controller_decision",
    reporting: "v0.1.1_takeover_and_handoff",
    concurrency: "project_limit_with_path_conflicts",
  },
  safetyFloor: {
    basicWorkItemRequired: true,
    explicitDeliveryStatusRequired: true,
    repositoryPathsConfined: true,
    allowedAndForbiddenPathsEnforced: true,
    destructiveGitCleanupForbidden: true,
    automaticMergeForbidden: true,
    automaticPushForbidden: true,
    shellCommandConstructionForbidden: true,
    validatedAtomicControlWritesRequired: true,
    historyOverwriteForbidden: true,
    sensitiveValuesPersistenceForbidden: true,
    machineFactsAuthoritative: true,
    failedFactsRetained: true,
  },
  capabilities: {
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
  },
});

function requestedProfile(request) {
  if (request === undefined || request === null) return STANDARD_PROFILE;
  if (request === STANDARD_POLICY) return STANDARD_PROFILE;
  if (typeof request === "string") return request;
  if (typeof request !== "object" || Array.isArray(request)) {
    throw new TypeError("Governance policy request must be a profile name or { profile }");
  }
  const keys = Object.keys(request);
  if (keys.length === 0) return STANDARD_PROFILE;
  if (keys.length !== 1 || keys[0] !== "profile") {
    throw new Error("Governance policy capability overrides are not supported");
  }
  return request.profile ?? STANDARD_PROFILE;
}

export function resolveGovernancePolicy(request) {
  const profile = requestedProfile(request);
  if (profile === STANDARD_PROFILE) return STANDARD_POLICY;
  if (profile === "minimal") {
    throw new Error('Governance profile "minimal" is not implemented');
  }
  if (profile === "enterprise") {
    throw new Error('Governance profile "enterprise" is not supported');
  }
  throw new Error(`Unknown governance profile: ${String(profile)}`);
}

export function isResolvedGovernancePolicy(value) {
  return value === STANDARD_POLICY;
}
