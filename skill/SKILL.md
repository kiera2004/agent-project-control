---
name: agent-project-control
description: Govern repository-scoped Coding Agent work through the Agent Project Control CLI and the current platform's native sub-agents. Use when taking over or continuing a Coding Agent project, recovering long-running project state, creating or assigning development Work Items, invoking sub-agents for development, coordinating multiple Coding Agents, checking an Agent execution, or verifying whether a task is truly complete. Do not use for explaining code, simple questions, one-off code examples with no project execution, or work unrelated to software-project governance.
---

# Agent Project Control

## Controller flow

Act as the sole Controller. Keep the CLI responsible for validation, Git facts, tests, persistence, and lifecycle transitions; use the current platform's native sub-agent capability for execution. Never use this CLI to create or run an LLM Agent.

1. Run `agent-control doctor`. Stop on errors; do not mutate files to hide diagnostics.
2. Run `agent-control takeover`. Read only its recommended `contextRefs` and the selected Work Item.
3. Select a dependency-satisfied, unlocked Work Item. If none exists, create one with `agent-control work-item create --from <draft.yaml>`, run `agent-control work-item validate <work-item-id>`, and confirm it appears in `agent-control work-item ready`. Refuse project-code changes until a valid Work Item exists.
4. Resolve governance from the validated project configuration and Work Item. Missing profile fields mean `standard`. Apply the project minimum and safety floor, then continuously evaluate Agent/writer count, active writers, dependencies, path conflicts, protected areas, baseline attribution, and requested evidence. Enterprise (`enterprise`) is unsupported and must fail explicitly.
5. Choose exactly one branch:
   - **Minimal:** only for one Agent, one writer, bounded low-risk paths, no coordination dependency, and an attributable attached-branch baseline. Run `agent-control work-item begin <work-item-id>`, invoke one native sub-agent, then run `agent-control work-item finish <work-item-id>`. A successful Minimal flow creates no Execution. It records baseline and changed-file facts, preserves boundary failures, and advances assurance only to the level supported by recorded checks; without verification it remains `unverified`.
   - **Standard:** use the full Execution lifecycle below. Standard is required whenever the project minimum or Work Item selects it, or any escalation trigger exists.
6. For Standard, check dependencies, locks, concurrency, `allowedPaths`, `forbiddenPaths`, and active write-path conflicts. Register with `agent-control execution register ...`; write mode requires a dedicated `codex/` branch, isolated worktree, and exact `baseCommit`, while read-only mode records the starting HEAD with no writable isolation fields. Registration persists an immutable policy snapshot. Run `agent-control execution start <execution-id>`, invoke one native platform sub-agent, and after dispatch run `agent-control work-item set-status <work-item-id> --delivery-status in_progress`. The sub-agent must not modify the Registry, Controller Decision, or project status.
7. Run `agent-control execution collect <execution-id> ...` with the structured executor report. Treat machine facts as authoritative. For every `requiredTests` command, run `agent-control execution test <execution-id> -- <registered command tokens>` exactly as registered, then run `agent-control execution inspect <execution-id>`.
8. Decide independently with exactly one `agent-control execution decide <execution-id> --accept|--reject|--retry --notes <text>`. Never accept failed tests, missing tests, boundary violations, forbidden-path changes, invalid commits, base/worktree mismatch, dirty write worktrees, read-only changes, false claims, or active policy drift. After an accepted decision, explicitly run `agent-control work-item set-status <work-item-id> --delivery-status implemented --assurance-level <evidence-supported-level>`. A rejected or retry-required decision must not advance delivery or assurance. After `--retry`, run `agent-control execution retry <old-execution-id> ...`, then `agent-control execution start <new-execution-id>`; never overwrite the old attempt or its snapshot.
9. On the normal accept or reject path, run `agent-control execution close <execution-id>` only when legal. Advance Work Item delivery to `integrated` and then `closed` only through explicit Controller status commands after integration. An accepted Execution never silently closes a Work Item. Re-run `agent-control takeover` and emit the standard handoff.

10. Apply the project's governance profile as a bounded operating mode, not as a reason to add ceremony indefinitely. `minimal` is for one bounded, low-risk writer; `standard` is the compatibility default; `enterprise` is unsupported and must stop with an explicit explanation. A profile may reduce process overhead, but never removes the safety floor or permits false assurance.
11. Perform a read-only Global Review at a bounded cadence: after 3–5 completed Work Items, after three retries of one Work Item, after repeated changes in one path area, or when the Controller detects growing gates, stale `implemented` items, or an excessive uncommitted control-plane diff. The review must return one of `continue`, `integrate`, `reprioritize`, `freeze_local_fix`, or `request_user_decision`; it must not silently rewrite the roadmap or create an unbounded gate chain.
12. Use a local-fix circuit breaker. When the same Work Item has three retries, the same path area has four recent executions, or new gates do not reduce a measured risk, stop creating another local write Execution and run Global Review first. Preserve evidence and request a new Work Item or user decision when scope changes.
13. Complete the closeout checkpoint after every accepted or rejected Execution: close the legal Execution, explicitly advance the Work Item through `implemented`/`integrated`/`closed` as evidence and integration permit, and remind the Controller to commit the control-plane changes at a bounded batch point. Do not leave accepted work or registry transitions indefinitely uncommitted.

## Automatic escalation and stops

Before work, route to Standard for multiple Agents or writers, an active writer, proposed parallel writes, dependencies, overlapping or uncertain paths, protected/high-risk areas, required tests/evidence/decision/isolation, or a Standard project minimum/Work Item override. During Minimal work, stop before status advancement when the branch becomes detached, the dirty baseline is unattributable or changes unexpectedly, paths cross the contract, a test fails, coordination appears, or policy requirements drift. Preserve files and history; establish a trustworthy Standard base or request authorization. Never reset user work to manufacture eligibility.

An active Standard Execution always uses its immutable registered snapshot. A raised minimum is drift: doctor/takeover warn and acceptance requires a new compliant Execution. A lowered minimum never weakens an existing Execution. Legacy `0.1` projects and Executions remain Standard-compatible without history rewriting.

## References

- Read [controller-lifecycle.md](references/controller-lifecycle.md) before takeover, profile routing, assignment, decision, or handoff.
- Read [work-item-contract.md](references/work-item-contract.md) before creating, changing, or selecting a Work Item.
- Read [execution-contract.md](references/execution-contract.md) before any Standard registration, start, retry, or close.
- Read [evidence-policy.md](references/evidence-policy.md) before Minimal finish or Standard collect, test, inspect, or decide.
- Read [git-isolation.md](references/git-isolation.md) before Standard write work or when branch, baseline, or isolation facts fail.
- Read [failure-handling.md](references/failure-handling.md) when doctor fails, Minimal must stop/escalate, an Agent stops, evidence is invalid, a decision is reject/retry, or authorization is needed.

## Authorization stops

Stop and request user authorization before expanding a Work Item's objective or paths, changing product scope or priorities, performing destructive Git actions, merging or pushing, accessing the network or secrets, running unregistered tests or commands, creating a missing repository/control plane, or resolving an ambiguity that materially changes the result. Preserve existing work and report the exact blocker while waiting.
