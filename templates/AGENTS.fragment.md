<!-- agent-project-control:start -->
## Agent Project Control

Before project execution, run `agent-control doctor` and `agent-control takeover`. Work only from a registered Work Item and read only its `contextRefs` by default.

- A write execution requires an isolated branch, worktree, and recorded base commit.
- Executors must stay within `allowedPaths` and must not write Controller decisions or the execution registry.
- The Controller independently collects Git and test evidence before accepting work.
- Failed tests, boundary violations, invalid isolation, and false completion claims block acceptance.
- Project control files are stored in `__CONTROL_DIR__/`.
<!-- agent-project-control:end -->
