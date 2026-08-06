# Execution contract

An Execution is one immutable attempt for one Work Item. Register it before work begins with mode, runtime, Agent identity, and baseline facts. Write attempts require an isolated `codex/` branch, dedicated worktree, and base commit. Read-only attempts require the starting HEAD baseline and no writable isolation fields.

Follow only legal transitions: `registered` to `running`; then evidence or failure paths; verification before acceptance; and legal closure or cancellation. Never rewrite old attempts. A retry decision must register a new Execution ID linked to the same Work Item.

The native sub-agent returns a structured report with summary, claimed changed files, risks, unresolved issues, and rollback notes. It must not edit the Registry, Controller Decision, Work Item state, or unrelated Work Item files. The Controller makes all persistent lifecycle changes through the CLI.
