# Execution contract

An Execution is one immutable Standard attempt for one Work Item. Minimal begin/finish does not create an Execution; if Minimal becomes ineligible, stop and register a new Standard attempt only after establishing a trustworthy base.

Register Standard before work begins with mode, runtime, Agent identity, baseline facts, and the resolved immutable policy snapshot. Write attempts require an isolated `codex/` branch, dedicated worktree, and base commit. Read-only attempts require the starting HEAD baseline and no writable isolation fields. Legacy `0.1` Executions are interpreted as Standard without rewriting them.

Follow only legal transitions: `registered` to `running`; then evidence or failure paths; verification before acceptance; and legal closure or cancellation. Collect, test, inspect, decide, close, doctor, and takeover use the captured policy snapshot rather than reconstructing current policy by profile name. A raised project minimum is reported as drift and requires a new compliant Execution for acceptance; a lowered minimum does not weaken an existing attempt.

Never rewrite old attempts. A retry decision must register a new Execution ID linked to the same Work Item; the retry receives a new snapshot resolved at its own registration. The native sub-agent returns a structured report with summary, claimed changed files, risks, unresolved issues, and rollback notes. It must not edit the Registry, Controller Decision, Work Item state, or unrelated Work Item files. The Controller makes all persistent lifecycle changes through the CLI.
