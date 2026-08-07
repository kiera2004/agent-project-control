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

1. Project work has a basic Work Item and explicit delivery status. Repository paths are normalized, confined to the repository, and checked against `allowedPaths` and `forbiddenPaths` before status advances.
2. APC never performs destructive Git cleanup, automatic merge or push. It does not turn user-provided commands into shell strings; executables and arguments remain separate.
3. Control-plane writes use validated temporary output and atomic replacement. A failed write cannot corrupt the last valid state, and existing history is never overwritten to simplify a retry or report.
4. Secrets, credentials, environment-variable values, and unrelated user data are not persisted in governance records.
5. Whenever machine facts are collected, they are authoritative over human or Agent claims. Conflicts and failed facts are retained rather than rewritten or hidden.

Execution registration, a dedicated branch/worktree, required tests, a complete Evidence record, a Controller Decision, and a new Execution for retry are **not** part of the global floor. They are Standard requirements. Minimal may omit them only while it remains inside the eligibility and escalation rules below.

A configuration that asks for behavior below this floor is invalid. Implementations MUST fail closed and explain the conflicting dimension; they MUST NOT silently weaken the floor.

## Profiles are policy dimensions

Profile handling MUST be centralized in a policy resolver. Product modules consume one resolved policy object and MUST NOT scatter checks such as `if (profile === "minimal")` across CLI, storage, Git, or evidence code.

The initial dimensions are:

| Dimension | Meaning | `minimal` | `standard` |
| --- | --- | --- | --- |
| `planning` | Required planning artifacts and presentation | Work Item only; roadmap and workstream views optional | Current v0.1.1 control-plane views |
| `context` | Default context-loading budget | Explicit Work Item `contextRefs` only | Current v0.1.1 behavior |
| `workItemAuthoring` | User-facing input | Compact draft materialized into the canonical Work Item | Canonical Work Item fields |
| `executionCheckpoints` | User-visible orchestration checkpoints | Basic Work Item start/finish; no Execution by default | Existing explicit Execution command sequence |
| `isolation` | Writer isolation | Current branch allowed with an explicit dirty baseline | Dedicated branch + worktree + base commit |
| `evidence` | Evidence required for status/assurance | Optional; baseline and changed-file visibility remain mandatory | Current v0.1.1 Evidence contract |
| `decision` | Acceptance record | Explicit Work Item status event; no Controller Decision by default | Current v0.1.1 Controller Decision |
| `reporting` | Takeover and handoff detail | Work Item, status, profile, baseline, changed files, blockers | Current v0.1.1 takeover and handoff |
| `concurrency` | Writer policy | Exactly one Agent and one writer | Project-configured v0.1.1 limit with conflict checks |

Dimensions need not form one global linear ordering. Each dimension MUST define its own ordering or merge rule so a project minimum can be applied deterministically. The safety floor is enforced independently of those orderings.

## Standard compatibility contract

`standard` is exactly the governance behavior shipped by v0.1.1. Selecting or implicitly resolving to `standard` MUST NOT change:

- accepted v0.1.1 configuration, Work Item, Execution, Evidence, or Decision documents;
- CLI command names, arguments, exit behavior, or explicit lifecycle checkpoints;
- the `.agent-control/` layout, Registry authority, locking, atomic writes, or backups;
- write isolation, path validation, required-test allowlisting, Inspector blockers, or Git fact collection; or
- takeover and handoff semantics.

Standard therefore requires the full v0.1.1 loop: register and start an Execution before Agent work; distinguish read-only and write modes; isolate writes on a dedicated branch/worktree with a base commit; run every registered required test; collect complete machine facts and the executor report; inspect; record a Controller Decision; validate lifecycle transitions; and create a new Execution for retry without overwriting history.

Projects with no profile fields resolve to `standard`. Existing Executions with no policy snapshot are interpreted as `standard@0.1.1` without rewriting their history. Introducing profile configuration therefore requires a future schema migration; profile keys MUST NOT be added to v0.1.1 documents, whose schemas reject unknown properties.

## Minimal flow

`minimal` deliberately reduces ceremony. It is intended only for bounded, low-risk work by one Agent and one writer in one repository.

### Commands

A future implementation MAY expose two conceptual checkpoints:

1. **Begin**: create/validate the basic Work Item, resolve and persist the profile/version, record the current branch, HEAD, dirty baseline, and starting status.
2. **Finish**: expose the resulting changed files and dirty state, enforce allowed/forbidden paths, record any optional checks, and explicitly update Work Item status and assurance.

Minimal does not require an Execution record, Execution Registry transitions, a dedicated branch/worktree, requiredTests, complete Evidence, an Inspector pass, a Controller Decision, or a new Execution ID for retry. Work may occur on the current branch. These omissions are the actual reduction in ceremony, not aliases that secretly recreate every Standard checkpoint.

The implementation MUST still show whether the starting tree was dirty and which files changed. It cannot describe changes as attributable to the task when the baseline makes that attribution unreliable. APC still does not launch a coding agent. The checkpoint names above are conceptual; this RFC does not claim new CLI syntax is implemented.

### Data

Minimal authoring requires a basic Work Item identity/title, objective, bounded `contextRefs`, `allowedPaths`, `forbiddenPaths`, and explicit status. Acceptance criteria and rollback notes SHOULD be present; dependencies and required tests are optional only while no escalation trigger applies.

The profile resolver/materializer supplies explicit defaults for canonical fields where a future schema requires them. Minimal does not create an untracked chat-only task. It persists the resolved profile/version and status history, even when it creates no Execution. Roadmap, workstream, quality-gate, Execution, Evidence, and Decision records may be absent from the routine Minimal flow.

### Evidence

The default Minimal fact path is:

```text
basic Work Item + resolved profile/version + explicit starting status
  -> branch/HEAD and dirty baseline exposed
  -> single-Agent change on the current branch
  -> changed files and resulting dirty state exposed
  -> allowed/forbidden-path evaluation
  -> explicit Work Item status/assurance event
```

Full Evidence is optional. If no verification evidence is run, assurance MUST remain `unverified`, regardless of delivery status or Agent prose. `static_checked`, `unit_tested`, `integration_tested`, and higher levels require the corresponding recorded evidence. If any machine facts are collected, they override conflicting claims and failed results remain visible.

### Automatic upgrade or stop triggers

Minimal eligibility is continuously checked. The resolver MUST upgrade the Work Item to Standard before project changes when any of these conditions is known:

- more than one Agent or writer, an existing active writer, or any proposed parallel write;
- overlapping or uncertain path ownership/conflicts;
- protected or high-risk areas, including authentication/authorization, credentials/cryptography, database schemas or migrations, CI, release/publishing, deployment, or infrastructure controls;
- a dependency chain or cross-task ordering that requires Execution-level coordination;
- a project minimum or Work Item requirement that asks for Standard isolation, tests, evidence, decision, or assurance; or
- a dirty or changing baseline from which this task's changed files cannot be attributed reliably.

If a trigger is discovered after work starts, APC MUST stop before advancing status. It preserves the current files and history, explains the trigger, and either upgrades through a newly registered Standard Execution from a trustworthy base or requests authorization. If a trustworthy base cannot be established without destructive cleanup, it stops; it never resets user work. Unknown risk or ambiguous ownership fails closed rather than remaining Minimal.

## Resolution order

A future profile-aware schema may add project `default`, project `minimum`, and a Work Item override. Resolution is deterministic:

1. Start with the project default. If absent, use `standard`.
2. Apply the Work Item override, if present, as the requested policy.
3. Clamp each requested dimension to the project minimum. If absent, the minimum is `minimal` plus the non-disableable safety floor.
4. Apply the non-disableable safety floor and validate cross-dimension constraints.
5. Persist the resolution using the storage rule appropriate to the resulting flow.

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

## Resolved-policy persistence

When an Execution is created, policy is resolved at registration and that Execution MUST carry an immutable `policySnapshot` containing at least:

- policy schema/version and resolver version;
- project default and project minimum used;
- Work Item override, if any;
- fully resolved dimension values;
- the safety-floor version;
- hashes or immutable revisions of the project configuration and Work Item; and
- resolution time.

Collect, test, inspect, decide, close, doctor, and takeover use that snapshot. A Standard retry receives a new Execution ID and a newly resolved snapshot; the old snapshot remains historical evidence. Takeover SHOULD display the resolved policy and warn when an active Execution is below the current project minimum.

Minimal work with no Execution MUST NOT invent an Execution solely to hold policy. Instead, the Work Item or an append-only status event stores at least the resolved profile (`minimal`), profile version, resolver version, project default/minimum and Work Item override used, relevant configuration/Work Item revisions, and resolution time. Later profile changes append a new event rather than replacing the prior resolution. If the work upgrades and creates an Execution, the newly registered Execution receives its own `policySnapshot`.

Executions created before snapshots exist are treated as `standard@0.1.1`. A migration MUST NOT invent a historical Work Item override or rewrite old decisions.

## Upgrade and downgrade rules

- **Before work begins:** project defaults, minimums, and Work Item overrides may change normally after validation.
- **Minimal without an Execution:** ordinary profile changes append a new Work Item/status policy event. They never rewrite the earlier resolved profile or baseline.
- **Automatic upgrade:** any trigger listed above changes the resolved requirement to Standard. Before work, register Standard normally. Mid-work, stop and preserve files; establish a trustworthy base and create a Standard Execution, or request authorization when that cannot be done safely.
- **Execution already registered:** ordinary policy changes apply only to new Executions. An active Execution's snapshot is immutable.
- **Manual upgrade:** a Work Item may request Standard at any time. Existing optional Minimal facts may be referenced, but Standard determines what must be recollected before acceptance.
- **Downgrade:** a Work Item cannot downgrade below the project minimum or safety floor. Standard cannot be downgraded while a trigger exists. An existing Execution and its Evidence/Decision remain Standard history even if later work resolves to Minimal.
- **Minimum raised:** existing snapshots remain historical, while doctor/takeover warn. Acceptance under the new minimum requires a new compliant Execution unless a separately versioned, non-disableable safety rule applies immediately.
- **Minimum lowered:** active Executions do not lose requirements. Only future Executions or future no-Execution Work Item events can resolve to the lower policy, and only when no escalation trigger exists.
- **Safety-floor revision:** a newly discovered critical safety requirement may invalidate or stop an active Execution immediately. Such a change must be versioned, explicit, and reported; snapshot immutability never grants permission to violate the current safety floor.

Profile changes never mutate prior Evidence or Controller Decisions.

## Enterprise is deferred

`enterprise` is not supported or designed by this RFC. APC has no validated enterprise permission model, distributed lock, hosted audit service, organizational policy distribution, approval workflow, or multi-repository control plane.

Enterprise requirements MUST be designed only after real feedback from teams operating APC, with documented problems, threat models, deployment constraints, and audit needs. Candidate topics may be recorded as research questions, but they are not commitments or supported capabilities. Documentation and release notes MUST NOT claim Enterprise support until an implemented design has independent evidence.

## Implementation acceptance criteria

A future implementation of this RFC is acceptable only when:

- one resolver produces the policy consumed by all modules;
- Standard compatibility fixtures prove unchanged v0.1.1 behavior;
- Minimal scenarios prove a genuine no-Execution/current-branch flow, single-writer enforcement, dirty-baseline and changed-file visibility, assurance limits, and every safety-floor or escalation blocker;
- resolution, snapshot, retry, upgrade, downgrade, and migration behavior have schema and integration tests;
- English and Simplified Chinese documentation remain substantively equivalent; and
- no release claims profile or Enterprise support before those tests pass.
