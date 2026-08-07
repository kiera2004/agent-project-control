const STANDARD_PROFILE = "standard";
const MINIMAL_PROFILE = "minimal";
const PROFILE_STRENGTH = Object.freeze({
  [MINIMAL_PROFILE]: 0,
  [STANDARD_PROFILE]: 1,
});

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

const MINIMAL_POLICY = deepFreeze({
  schemaVersion: "0.1",
  resolverVersion: "0.1.0",
  profile: MINIMAL_PROFILE,
  profileVersion: "0.1.0",
  safetyFloorVersion: "0.1.0",
  dimensions: {
    planning: "basic_work_item_only",
    context: "explicit_work_item_context_refs",
    workItemAuthoring: "compact_materialized_work_item",
    executionCheckpoints: "basic_work_item_begin_finish",
    isolation: "current_branch_attributable_baseline",
    evidence: "optional_checks_with_mandatory_change_facts",
    decision: "explicit_work_item_status_event",
    reporting: "minimal_baseline_changes_and_blockers",
    concurrency: "single_agent_single_writer",
  },
  safetyFloor: STANDARD_POLICY.safetyFloor,
  capabilities: {
    executionRegistrationRequired: false,
    explicitExecutionStartRequired: false,
    writeIsolationRequired: false,
    completeEvidenceRequired: false,
    controllerDecisionRequired: false,
    retryCreatesNewExecution: false,
    currentBranchWriteAllowed: true,
    beginFinishCheckpointsRequired: true,
    baselineFactsRequired: true,
    changedFilesRequired: true,
    finalDirtyStateRequired: true,
    boundariesRequired: true,
    forbiddenPathsRequired: true,
    optionalVerificationChecks: true,
    assuranceCappedByRecordedChecks: true,
    singleAgentRequired: true,
    singleWriterRequired: true,
    activeWriterRequiresStandard: true,
    dependenciesRequireStandard: true,
    pathConflictsRequireStandard: true,
    highRiskPathsRequireStandard: true,
    attributableDirtyBaselineRequired: true,
  },
  eligibility: {
    maximumAgents: 1,
    maximumWriters: 1,
    highRiskPathPatterns: [
      "auth/**",
      "**/auth/**",
      "authorization/**",
      "**/authorization/**",
      "credentials/**",
      "**/credentials/**",
      "crypto/**",
      "**/crypto/**",
      "cryptography/**",
      "**/cryptography/**",
      "database/**",
      "**/database/**",
      "db/migrations/**",
      "**/db/migrations/**",
      "migrations/**",
      "**/migrations/**",
      ".github/workflows/**",
      ".gitlab-ci.yml",
      "azure-pipelines.yml",
      "release/**",
      "**/release/**",
      "deployment/**",
      "**/deployment/**",
      "infrastructure/**",
      "**/infrastructure/**",
      "infra/**",
      "**/infra/**",
      "terraform/**",
      "**/terraform/**",
    ],
  },
});

const RESOLVED_POLICIES = new Set([STANDARD_POLICY, MINIMAL_POLICY]);

function requestedProfile(request) {
  if (request === undefined || request === null) return STANDARD_PROFILE;
  if (request === STANDARD_POLICY) return STANDARD_PROFILE;
  if (request === MINIMAL_POLICY) return MINIMAL_PROFILE;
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
  if (profile === MINIMAL_PROFILE) return MINIMAL_POLICY;
  if (profile === "enterprise") {
    throw new Error('Governance profile "enterprise" is not supported');
  }
  throw new Error(`Unknown governance profile: ${String(profile)}`);
}

function assertProfile(profile, field) {
  if (profile === STANDARD_PROFILE || profile === MINIMAL_PROFILE) return profile;
  if (profile === "enterprise") {
    throw new Error(`Governance profile "enterprise" is not supported for ${field}`);
  }
  throw new Error(`Unknown governance profile for ${field}: ${String(profile)}`);
}

export function resolveGovernancePolicySelection({
  projectDefault = STANDARD_PROFILE,
  projectMinimum = MINIMAL_PROFILE,
  workItemOverride = null,
} = {}) {
  const defaultProfile = assertProfile(projectDefault, "project default");
  const minimumProfile = assertProfile(projectMinimum, "project minimum");
  const overrideProfile = workItemOverride === null || workItemOverride === undefined
    ? null
    : assertProfile(workItemOverride, "Work Item override");
  const requestedProfile = overrideProfile ?? defaultProfile;
  const resolvedProfile = PROFILE_STRENGTH[requestedProfile] < PROFILE_STRENGTH[minimumProfile]
    ? minimumProfile
    : requestedProfile;
  const policy = resolveGovernancePolicy(resolvedProfile);

  return deepFreeze({
    schemaVersion: "0.2",
    resolverVersion: "0.2.0",
    requested: {
      projectDefault: defaultProfile,
      projectMinimum: minimumProfile,
      workItemOverride: overrideProfile,
      effectiveProfile: requestedProfile,
    },
    resolvedProfile,
    clampedToMinimum: resolvedProfile !== requestedProfile,
    safetyFloorVersion: policy.safetyFloorVersion,
    policy,
  });
}

export function resolveGovernancePolicyForWorkItem({ config = {}, workItem = {} } = {}) {
  return resolveGovernancePolicySelection({
    projectDefault: config.governance?.default ?? STANDARD_PROFILE,
    projectMinimum: config.governance?.minimum ?? MINIMAL_PROFILE,
    workItemOverride: workItem.governanceProfile ?? null,
  });
}

export function isResolvedGovernancePolicy(value) {
  return RESOLVED_POLICIES.has(value);
}
