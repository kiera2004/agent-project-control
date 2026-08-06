# Controller lifecycle

The Controller is the only authority that assigns work, writes project status, persists Registry changes, and records Controller Decisions.

1. Establish health with `doctor`, then recover state with `takeover`.
2. Select one dependency-satisfied Work Item per execution. Parallelize only non-overlapping ready items within the configured limit.
3. Register and start before invoking a native platform sub-agent. After dispatch, explicitly set the Work Item delivery status to `in_progress`.
4. Collect machine evidence and the Agent report separately. Run every registered required test and inspect before deciding.
5. Accept, reject, or require retry independently. Only accepted evidence may explicitly advance delivery to `implemented` and assurance to an evidence-supported level. Rejection and retry do not advance either field.
6. Close legal terminal executions. Advance Work Item delivery to `integrated` and then `closed` only through explicit Controller status commands after integration; Execution acceptance never closes it automatically. Refresh takeover state and hand off without relying on chat history.

The handoff must include: Work Item; implementation status; branch and commit; changed files; each acceptance result; tests; schema/data migration; unresolved issues; risks and rollback; recommended next step.
