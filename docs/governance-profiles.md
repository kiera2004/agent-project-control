# RFC: Governance Profiles

Status: Implemented and locally evaluated for schema 0.2. This document does not rewrite the v0.1.1 compatibility contract or historical records.

Chinese mirror: [简体中文](zh-CN/docs/governance-profiles.md)

The implementation evidence is bounded to the deterministic local scenarios and environment recorded in [Governance Profiles 0.2 Evaluation](evaluations/governance-profiles-0.2.md). It does not establish production, commercial, real-user, Enterprise, or unobserved-platform validation.

## Purpose

Agent Project Control (APC) offers two implemented governance profiles. Minimal removes Execution ceremony for bounded low-risk work while retaining the safety floor. Standard preserves the full v0.1.1 lifecycle and is the compatibility default. A profile is a versioned policy bundle, not an alternate runtime, storage engine, or security mode.

## Non-disableable safety floor

Both profiles enforce these rules:

1. Work has a basic Work Item and explicit delivery status. Repository paths are normalized, confined, and checked against `allowedPaths` and `forbiddenPaths`.
2. APC never performs destructive Git cleanup, automatic merge, or automatic push. Commands execute as an executable plus argument array, never a constructed shell string.
3. Control-plane writes are validated and atomic; failed writes preserve the last valid state and history is not overwritten.
4. Governance records exclude secrets, credentials, environment-variable values, and unrelated user data.
5. Machine facts are authoritative over Agent claims. Conflicts and failed facts remain visible.

Execution registration, isolated write worktrees, complete Evidence, Controller Decisions, and new Execution IDs for retries are Standard requirements. Minimal may omit them only while every eligibility condition remains true.

## Implemented profiles

| Dimension | Minimal | Standard |
| --- | --- | --- |
| Planning/context | Basic Work Item and explicit `contextRefs` | Existing control-plane views and canonical Work Item |
| Checkpoints | Work Item begin/finish; no Execution | Full register-to-close Execution lifecycle |
| Isolation | Current attached branch with an attributable baseline | Dedicated branch, worktree, and base commit for writes |
| Evidence/decision | Baseline, changed files, boundary facts, optional checks, explicit status event | Complete machine Evidence, executor report, inspect, Controller Decision |
| Assurance | Capped by recorded passing checks; otherwise `unverified` | Capped by collected and accepted evidence |
| Concurrency | Exactly one Agent and one writer | Configured limit plus path-conflict checks |

Policy resolution is centralized. Product modules consume the resolved policy capabilities instead of scattering profile-name checks.

## Resolution and configuration

Resolution order is deterministic:

1. Use the project default; absent settings resolve to Standard.
2. Apply a Work Item override.
3. Clamp to the project minimum.
4. Apply the safety floor and cross-dimension constraints.
5. Persist a Minimal status-policy event or a Standard Execution snapshot.

Schema 0.2 configuration:

```yaml
schemaVersion: "0.2"
governance:
  default: minimal
  minimum: minimal
```

A Work Item may request stronger governance:

```yaml
schemaVersion: "0.2"
governanceProfile: standard
```

Unknown profiles fail explicitly. `enterprise` is unsupported. Schema 0.1 documents remain valid and reject new profile fields; projects with no profile settings and legacy Executions resolve to Standard without history rewriting.

## Minimal lifecycle

Minimal is intended for one Agent and one writer making a bounded, low-risk repository-local change:

```sh
agent-control doctor
agent-control takeover
agent-control work-item begin WI-DOCS-001
# invoke one native platform sub-agent
agent-control work-item finish WI-DOCS-001
```

Begin validates eligibility and records the resolved profile/version, current attached branch, HEAD, dirty baseline, and starting status. Finish exposes actual changed files and final dirty state, enforces boundaries, records optional check outcomes, and explicitly advances Work Item status and assurance when supported.

A successful Minimal flow creates no Execution. It must not invent an Execution merely to resemble Standard. If no verification is recorded, assurance remains `unverified` regardless of delivery status or Agent prose.

## Automatic escalation and stop rules

Before changes, Minimal automatically resolves to Standard when APC observes:

- more than one Agent or writer, an active writer, or proposed parallel writes;
- dependencies or cross-task coordination;
- overlapping, conflicting, or uncertain path ownership;
- authentication/authorization, credentials/cryptography, database schema/migration, CI, release/publishing, deployment, or infrastructure paths;
- requirements for Standard isolation, tests, Evidence, decisions, or assurance; or
- a Standard project minimum or Work Item override.

After Minimal begins, APC stops before status advancement if the branch becomes detached, the dirty baseline is unattributable or changes unexpectedly, files cross allowed/forbidden boundaries, a recorded check fails, coordination appears, or policy requirements drift. It preserves files and facts. The Controller must establish a trustworthy base for a new Standard Execution or request authorization; APC never resets user work to manufacture eligibility.

## Standard lifecycle and snapshots

Standard remains the full compatibility path:

```text
doctor -> takeover -> resolve -> register -> start -> Agent
  -> collect -> registered tests -> inspect -> decide -> explicit status -> close
```

Write attempts require an isolated branch/worktree and exact base commit. Read-only attempts record the starting HEAD and must produce no changes. Failed or missing tests, boundary violations, forbidden paths, invalid commits, base/worktree mismatch, dirty write isolation, read-only changes, false claims, and policy drift block acceptance. Retry creates a new Execution ID and preserves the old attempt.

Every schema 0.2 Execution captures an immutable policy snapshot at registration: selected/resolved profiles, versions, capabilities, safety floor, resolution inputs/time, and configuration/Work Item digests. Lifecycle operations use those captured semantics, not the current policy definition reconstructed from a name. A retry receives a new snapshot. Legacy schema 0.1 Execution history is interpreted as Standard and is never rewritten.

Raising the current minimum leaves old snapshots historical; doctor/takeover report active drift and acceptance requires a new compliant Execution. Lowering the minimum never weakens an active Execution. A newly versioned non-disableable safety rule may still stop unsafe work.

## Assurance limits

Delivery and assurance are independent. Minimal and Standard can advance assurance only to the level demonstrated by recorded passing evidence. Static checks cannot support unit-tested assurance; unit tests cannot support integration, end-to-end, live, or production claims. A failed or absent check cannot be hidden by an Agent report. Local deterministic scenarios do not prove production behavior or cross-platform support.

## Enterprise is unsupported

APC has no validated enterprise permission model, distributed lock, hosted audit service, organizational policy distribution, approval workflow, or multi-repository control plane. Enterprise is neither implemented nor advertised. Future design requires separately documented user evidence, threat models, deployment constraints, implementation, and independent evaluation.
