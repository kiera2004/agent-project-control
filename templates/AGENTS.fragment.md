<!-- agent-project-control:start -->
## Agent Project Control

Before project execution, run `agent-control doctor` and `agent-control takeover`. Work only from a registered Work Item, read only its `contextRefs` by default, and resolve its governance profile. Missing profile settings mean Standard; Enterprise is unsupported.

- Minimal is only for one Agent and one writer doing bounded low-risk work. Use Work Item begin/finish and do not invent an Execution; no recorded verification means assurance remains `unverified`.
- Multiple/parallel writers, dependencies, uncertain or high-risk paths, detached or unattributable/changing baselines, failed checks, boundary violations, and policy drift require Standard or a stop before status advances.
- A Standard write Execution requires an isolated branch, worktree, recorded base commit, and immutable registered policy snapshot.
- Executors must stay within `allowedPaths` and must not write Controller decisions or the execution registry.
- The Controller independently collects Git and test evidence before accepting work.
- Failed tests, boundary violations, invalid isolation, and false completion claims block acceptance.
- Project control files are stored in `__CONTROL_DIR__/`.
<!-- agent-project-control:end -->
