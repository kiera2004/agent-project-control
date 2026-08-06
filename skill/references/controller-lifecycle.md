# Controller lifecycle

The Controller is the only authority that assigns work, writes project status, persists Registry changes, and records Controller Decisions.

1. Establish health with `doctor`, then recover state with `takeover`.
2. Select one dependency-satisfied Work Item per execution. Parallelize only non-overlapping ready items within the configured limit.
3. Register before invoking a native platform sub-agent. Keep the Execution identity bound to exactly one Work Item.
4. Collect machine evidence and the Agent report separately. Run every registered required test and inspect before deciding.
5. Accept, reject, or require retry independently. Only accepted evidence may advance delivery; rejection never marks the Work Item complete.
6. Close legal terminal executions, refresh takeover state, and hand off without relying on chat history.

The handoff must include: Work Item; implementation status; branch and commit; changed files; each acceptance result; tests; schema/data migration; unresolved issues; risks and rollback; recommended next step.
