---
name: agent-project-control
description: Govern repository-scoped Coding Agent work through the Agent Project Control CLI and the current platform's native sub-agents. Use when taking over or continuing a Coding Agent project, recovering long-running project state, creating or assigning development Work Items, invoking sub-agents for development, coordinating multiple Coding Agents, checking an Agent execution, or verifying whether a task is truly complete. Do not use for explaining code, simple questions, one-off code examples with no project execution, or work unrelated to software-project governance.
---

# Agent Project Control

## Controller flow

Act as the sole Controller. Keep the CLI responsible for validation, Git facts, tests, persistence, and lifecycle transitions; use the current platform's native sub-agent capability for execution. Never use this CLI to create or run an LLM Agent.

1. Run `agent-control doctor`. Stop on errors; do not mutate files to hide diagnostics.
2. Run `agent-control takeover`. Read only its recommended `contextRefs` and the selected Work Item.
3. Select a current Work Item. If none exists, create one with `agent-control work-item create --from <draft.yaml>`, then run `agent-control work-item validate <work-item-id>` and confirm it appears in `agent-control work-item ready`. Refuse project-code changes until a valid Work Item exists.
4. Check dependencies, locks, concurrency, `allowedPaths`, `forbiddenPaths`, and active write-path conflicts. Choose `read-only` or `write` mode.
5. Register the Execution with `agent-control execution register ...`. For write mode, require a dedicated `codex/` branch, an isolated worktree, and the exact `baseCommit`; for read-only mode, register the starting HEAD as `baseCommit` with no branch or worktree.
6. Run `agent-control execution start <execution-id>`, then invoke one native platform sub-agent for that Work Item. After dispatch, run `agent-control work-item set-status <work-item-id> --delivery-status in_progress`. The sub-agent may return only a structured execution report; it must not modify the Registry, Controller Decision, or project status.
7. Run `agent-control execution collect <execution-id> ...` with the returned report. Treat machine facts as authoritative over Agent claims.
8. For every command listed in `requiredTests`, run `agent-control execution test <execution-id> -- <registered command tokens>` exactly as registered.
9. Run `agent-control execution inspect <execution-id>`.
10. Decide independently with exactly one of `agent-control execution decide <execution-id> --accept|--reject|--retry --notes <text>`. Never accept failed tests, boundary violations, forbidden-path changes, missing or mismatched Git isolation, dirty write worktrees, read-only changes, or false claims. After an accepted decision, explicitly run `agent-control work-item set-status <work-item-id> --delivery-status implemented --assurance-level <evidence-supported-level>`; never claim a higher assurance than the collected evidence supports. A rejected or retry-required decision must not advance delivery or assurance. After `--retry`, run `agent-control execution retry <old-execution-id> ...` to create a fresh Execution ID, run `agent-control execution start <new-execution-id>`, and resume from native sub-agent dispatch; never overwrite the old attempt.
11. On the normal accept or reject path, run `agent-control execution close <execution-id>` only when closure is legal. Treat `integrated` and `closed` as separate, explicit Controller actions after integration, using `agent-control work-item set-status`; an accepted Execution never silently closes a Work Item. Re-run `agent-control takeover` and emit the standard handoff: Work Item, implementation status, branch and commit, changed files, each acceptance result, tests, schema/data migration, unresolved issues, risks and rollback, and recommended next step.

## References

- Read [controller-lifecycle.md](references/controller-lifecycle.md) before takeover, assignment, decision, or handoff.
- Read [work-item-contract.md](references/work-item-contract.md) before creating, changing, or selecting a Work Item.
- Read [execution-contract.md](references/execution-contract.md) before registering, starting, retrying, or closing an Execution.
- Read [evidence-policy.md](references/evidence-policy.md) before collect, test, inspect, or decide.
- Read [git-isolation.md](references/git-isolation.md) before any write Execution or when isolation facts fail.
- Read [failure-handling.md](references/failure-handling.md) when doctor fails, an Agent stops, evidence is invalid, a decision is reject/retry, or authorization is needed.

## Authorization stops

Stop and request user authorization before expanding a Work Item's objective or paths, changing product scope or priorities, performing destructive Git actions, merging or pushing, accessing the network or secrets, running unregistered tests or commands, creating a missing repository/control plane, or resolving an ambiguity that materially changes the result. Preserve existing work and report the exact blocker while waiting.
