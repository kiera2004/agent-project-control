# Git isolation

Obtain repository root, branch, HEAD, commit existence, merge base, changed and untracked files, worktree list, worktree branch, cleanliness, and base relationship through the CLI's shared Git fact layer.

For each write Execution:

- record the exact base commit before dispatch;
- use a dedicated worktree and a `codex/` branch;
- ensure the worktree belongs to that branch and remains inside the authorized execution scope;
- reject overlapping active write paths;
- never reuse another attempt's worktree as implicit isolation.

Do not run destructive reset or checkout, force-delete a branch or worktree, merge, or push automatically. Stop for authorization when integration or destructive recovery is proposed. Preserve dirty or unrelated user work.
