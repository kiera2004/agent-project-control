# RFC: Governance Profiles

Status: Proposed; no profile selection is implemented in v0.1.1.

This document is authoritative. The Simplified Chinese document is a substantive translation. In a conflict, this English document controls.

## Purpose

Agent Project Control (APC) currently exposes one governance behavior. This RFC defines how a future release can offer a smaller `minimal` experience while preserving the existing behavior as `standard`. A profile is a named policy bundle, not an alternate runtime, storage engine, or security mode.

The goals are to:

- reduce ceremony for small, repository-local changes without weakening safety;
- keep v0.1.1 projects and commands fully compatible under `standard`;
- make policy resolution explicit and auditable for every Execution; and
- leave room for evidence-based evolution without prematurely claiming an Enterprise product.

The key words MUST, MUST NOT, REQUIRED, SHOULD, SHOULD NOT, and MAY are normative.

## Non-disableable safety floor

Every profile and override MUST enforce the following floor. No project setting, Work Item, migration, or future profile may turn these rules off.

1. A valid Work Item is required before project code is changed. Its repository paths are normalized, confined to the repository, and checked against allowed and forbidden paths.
2. The Controller is the only authority that writes the Execution Registry, Controller Decision, delivery status, and assurance level. An executor may only return a report.
3. Every write Execution uses a dedicated branch and worktree with a recorded base commit. Read-only and write modes remain distinct.
4. Git and test machine facts are authoritative over executor claims. A mismatch is retained and blocks acceptance; it is never rewritten to match the report.
5. Invalid or missing commits, base mismatches, missing or mismatched worktrees, dirty write worktrees, boundary violations, forbidden paths, read-only changes, false claims, missing registered tests, and failed tests block acceptance.
6. Required tests are registered in the Work Item and executed as executable-and-argument arrays without shell-string construction. Secrets and environment variables are not persisted as evidence.
7. Execution state transitions are validated. Retry creates a new Execution ID and preserves the prior attempt, evidence, and decision.
8. Registry writes remain Controller-only, locked, schema-validated, temporary-file based, atomically replaced, and recoverable from the most recent valid backup.
9. APC never performs destructive Git cleanup, automatic merge or push, or automatic LLM-agent launch. Network access remains off by default.

A configuration that asks for behavior below this floor is invalid. Implementations MUST fail closed and explain the conflicting dimension; they MUST NOT silently weaken the floor.

## Profiles are policy dimensions

Profile handling MUST be centralized in a policy resolver. Product modules consume one resolved policy object and MUST NOT scatter checks such as `if (profile === "minimal")` across CLI, storage, Git, or evidence code.

The initial dimensions are:

| Dimension | Meaning | `minimal` | `standard` |
| --- | --- | --- | --- |
| `planning` | Required planning artifacts and presentation | Work Item only; roadmap and workstream views optional | Current v0.1.1 control-plane views |
| `context` | Default context-loading budget | Explicit Work Item `contextRefs` only | Current v0.1.1 behavior |
| `workItemAuthoring` | User-facing input | Compact draft materialized into the canonical Work Item | Canonical Work Item fields |
| `executionCheckpoints` | User-visible orchestration checkpoints | Bundled preparation and verification UX MAY be offered | Existing explicit command sequence |
| `evidence` | Evidence required for acceptance | Core Git, isolation, boundary, claim, and registered-test facts | Current v0.1.1 evidence contract |
| `reporting` | Takeover and handoff detail | Current item/execution, blockers, decision, next step | Current v0.1.1 takeover and handoff |
| `concurrency` | Default parallel write policy | One write Execution by default | Project-configured v0.1.1 limit |

Dimensions need not form one global linear ordering. Each dimension MUST define its own ordering or merge rule so a project minimum can be applied deterministically. The safety floor is enforced independently of those orderings.

## Standard compatibility contract

`standard` is exactly the governance behavior shipped by v0.1.1. Selecting or implicitly resolving to `standard` MUST NOT change:

- accepted v0.1.1 configuration, Work Item, Execution, Evidence, or Decision documents;
- CLI command names, arguments, exit behavior, or explicit lifecycle checkpoints;
- the `.agent-control/` layout, Registry authority, locking, atomic writes, or backups;
- write isolation, path validation, required-test allowlisting, Inspector blockers, or Git fact collection; or
- takeover and handoff semantics.

Projects with no profile fields resolve to `standard`. Existing Executions with no policy snapshot are interpreted as `standard@0.1.1` without rewriting their history. Introducing profile configuration therefore requires a future schema migration; profile keys MUST NOT be added to v0.1.1 documents, whose schemas reject unknown properties.

## Minimal flow

`minimal` reduces authoring and user-visible checkpoints, not verification. It is intended for bounded changes in one repository.

### Commands

A future implementation MAY provide the following conceptual three-checkpoint UX:

1. **Prepare**: doctor + takeover + compact Work Item materialization + validation + Execution registration/start.
2. **Verify**: collect Git facts + execute every registered test + inspect.
3. **Decide**: accept/reject/retry + explicit Execution close and explicit Work Item transitions.

These are orchestration bundles only. They MUST call the same domain operations, persist the same lifecycle transitions, and stop at the same authorization boundaries as the explicit commands. They MUST NOT launch a coding agent. Until such bundles are implemented, a `minimal` policy uses the existing v0.1.1 commands; this RFC does not claim new CLI syntax is available.

### Data

Minimal authoring MAY ask the user only for an ID/title, objective, bounded `contextRefs`, `allowedPaths`, acceptance criteria, and registered tests. The resolver/materializer supplies explicit safe defaults for the remaining canonical fields, for example an empty dependency list, `general` workstream, unverified assurance, and a declared rollback strategy.

Canonical storage MUST still validate against the versioned Work Item, Execution, Evidence, and Decision contracts. Minimal mode does not create a second schema or an informal task record. Roadmap, workstream, and quality-gate presentation MAY be omitted from the routine flow, but their absence cannot relax path ownership, dependencies, or acceptance blockers when those policies are declared.

### Evidence

The minimal evidence path is:

```text
registered Work Item + starting Git facts
  -> immutable Execution identity and isolation facts
  -> executor report
  -> machine-derived commit and changed files
  -> boundary/forbidden-path evaluation
  -> every registered test result
  -> Inspector blockers
  -> Controller Decision
```

Minimal mode MUST retain all machine facts needed to reproduce the decision. It MAY render a shorter report, but cannot omit facts from storage because they are inconvenient or failed. Assurance remains separate from delivery status and cannot exceed the evidence actually collected.

## Resolution order

A future profile-aware schema may add project `default`, project `minimum`, and a Work Item override. Resolution is deterministic:

1. Start with the project default. If absent, use `standard`.
2. Apply the Work Item override, if present, as the requested policy.
3. Clamp each requested dimension to the project minimum. If absent, the minimum is `minimal` plus the non-disableable safety floor.
4. Apply the non-disableable safety floor and validate cross-dimension constraints.
5. Materialize and persist the resolved policy snapshot when registering the Execution.

In compact form:

```text
resolved = safetyFloor(
  clampByDimension(workItemOverride ?? projectDefault ?? standard, projectMinimum ?? minimal)
)
```

An override may strengthen any dimension. It may request a weaker dimension only down to the project minimum and never below the safety floor. Unknown profiles, dimensions, or incomparable values are errors rather than fallback opportunities.

The configuration syntax below is illustrative and invalid under v0.1.1 until a schema migration is implemented:

```yaml
governance:
  default: minimal
  minimum: minimal
```

```yaml
governanceProfile: standard
```

## Execution policy snapshot

Policy is resolved at Execution registration, not repeatedly inferred from mutable files. Each future Execution record MUST carry an immutable `policySnapshot` containing at least:

- policy schema/version and resolver version;
- project default and project minimum used;
- Work Item override, if any;
- fully resolved dimension values;
- the safety-floor version;
- hashes or immutable revisions of the project configuration and Work Item; and
- resolution time.

Collect, test, inspect, decide, close, doctor, and takeover use this snapshot. A retry receives a new Execution ID and a newly resolved snapshot; the old snapshot remains historical evidence. Takeover SHOULD display the resolved policy and warn when an active Execution is below the current project minimum.

Executions created before snapshots exist are treated as `standard@0.1.1`. A migration MUST NOT invent a historical Work Item override or rewrite old decisions.

## Upgrade and downgrade rules

- **Before registration:** project defaults, minimums, and Work Item overrides may change normally after validation.
- **After registration:** ordinary policy changes apply only to new Executions. An active Execution's snapshot is immutable.
- **Upgrade:** to require stronger evidence or checkpoints for active work, cancel or decide the current Execution as appropriate and register a new Execution. Already collected evidence may be referenced, but the new policy determines what must be recollected.
- **Downgrade:** a Work Item cannot downgrade below the project minimum or safety floor. After evidence collection begins, a downgrade requires a new Execution and cannot erase blockers or raise assurance.
- **Minimum raised:** existing snapshots remain historical, while doctor/takeover warn. Acceptance under the new minimum requires a new compliant Execution unless a separately versioned, non-disableable safety rule applies immediately.
- **Minimum lowered:** active Executions do not lose requirements. Only future registrations can resolve to the lower policy.
- **Safety-floor revision:** a newly discovered critical safety requirement may invalidate or stop an active Execution immediately. Such a change must be versioned, explicit, and reported; snapshot immutability never grants permission to violate the current safety floor.

Profile changes never mutate prior Evidence or Controller Decisions.

## Enterprise is deferred

`enterprise` is not supported or designed by this RFC. APC has no validated enterprise permission model, distributed lock, hosted audit service, organizational policy distribution, approval workflow, or multi-repository control plane.

Enterprise requirements MUST be designed only after real feedback from teams operating APC, with documented problems, threat models, deployment constraints, and audit needs. Candidate topics may be recorded as research questions, but they are not commitments or supported capabilities. Documentation and release notes MUST NOT claim Enterprise support until an implemented design has independent evidence.

## Implementation acceptance criteria

A future implementation of this RFC is acceptable only when:

- one resolver produces the policy consumed by all modules;
- Standard compatibility fixtures prove unchanged v0.1.1 behavior;
- Minimal scenarios prove fewer user-facing steps while exercising every safety-floor blocker;
- resolution, snapshot, retry, upgrade, downgrade, and migration behavior have schema and integration tests;
- English and Simplified Chinese documentation remain substantively equivalent; and
- no release claims profile or Enterprise support before those tests pass.
