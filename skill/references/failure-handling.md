# Failure handling

- If `doctor` fails, stop governed execution, report file-specific diagnostics, and repair only under an authorized Work Item.
- If dependencies, locks, concurrency, or paths block work, leave state intact and report the precise blocker.
- If a sub-agent requests scope outside its contract, stop it and request a Work Item change; do not silently broaden paths.
- If collection or inspection exposes failed tests, false claims, boundary violations, or isolation errors, reject or require retry. Never accept first and repair evidence later.
- If retry is chosen, preserve the old Execution and register a new ID with a fresh valid baseline and isolation.
- If persistence fails, do not reconstruct or overwrite the Registry manually; retain the last valid file and backup, then diagnose through the Controller path.
- If a requested action needs destructive Git, network, secrets, merge, push, new control-plane creation, or material scope change, stop and request explicit user authorization.
- If the same Work Item reaches three retries, the same path area accumulates four recent executions, or added gates do not reduce a measured risk, trip the local-fix circuit breaker. Stop before another write Execution and run the bounded Global Review; preserve all prior evidence.
- If accepted work or Registry transitions remain uncommitted beyond the project's bounded batch point, report a closeout/commit reminder. Do not fabricate completion or rewrite history to make the control plane appear clean.
