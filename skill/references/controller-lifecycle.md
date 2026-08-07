# Controller lifecycle

The Controller is the only authority that assigns work, writes project status, persists Registry changes, and records Controller Decisions.

1. Establish health with `doctor`, recover state with `takeover`, select one dependency-satisfied Work Item, and resolve its governance profile. Missing profile fields preserve the Standard compatibility default.
2. Route eligible one-Agent, one-writer, bounded low-risk work to Minimal. `work-item begin` records the attached branch, HEAD, dirty baseline, resolved policy event, and starting status. Invoke one native sub-agent, then use `work-item finish` to expose changed files, enforce boundaries, record optional checks, and explicitly advance status. This successful path has no Execution.
3. Route Standard requirements and every Minimal escalation trigger to the full lifecycle: register, start, dispatch, collect, test, inspect, decide, and legally close. After dispatch, explicitly set delivery to `in_progress`.
4. Stop Minimal before status advancement for multiple/parallel writers, active writers, dependencies, path overlap or uncertainty, protected areas, detached or unattributable/changing dirty baselines, boundary violations, failed checks, or policy drift. Preserve files; never reset them to force eligibility. Establish a trustworthy Standard base or request authorization.
5. For Standard, collect machine evidence and the Agent report separately. Run every registered required test and inspect before deciding. The Execution's registered policy snapshot is immutable and controls its lifecycle; later policy changes do not rewrite it.
6. Accept, reject, or require retry independently. Standard rejection and retry do not advance delivery or assurance. Minimal and Standard may raise assurance only to the level supported by recorded passing evidence; without verification, assurance remains `unverified` even when delivery advances.
7. Close legal terminal Executions. Advance delivery to `integrated` and then `closed` only through explicit Controller status commands after integration. Refresh takeover state and hand off without relying on chat history.

The handoff must include: Work Item; implementation status; resolved profile; branch and commit or Minimal baseline; changed files; each acceptance result; tests/checks; schema/data migration; unresolved issues; risks and rollback; recommended next step.
