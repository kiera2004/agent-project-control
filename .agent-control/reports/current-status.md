# Current Status

Agent Project Control v0.1.1 is publicly released and is the recommended MVP version. All planned implementation, evaluation, documentation, and publication Work Items are closed.

Verification summary:

- Public repository: `https://github.com/kiera2004/agent-project-control`.
- npm package `agent-project-control@0.1.1` is public and the `latest` tag resolves to `0.1.1`.
- GitHub Release `v0.1.1` points to commit `4b26b5c3886bed22905baf4bf826d8c04086057e`.
- GitHub CI passes on Linux, macOS, and Windows with Node.js 20, 22, and 24. One Windows Node 20 file-lock test encountered a runner-level transient `EPERM`; the isolated failed job passed unchanged on rerun.
- GitHub OIDC Trusted Publishing successfully published `0.1.1` from `.github/workflows/publish.yml`; no npm token is stored in the repository.
- A fresh npm consumer installed `agent-project-control@latest`, reported version `0.1.1`, initialized a control plane, and passed `doctor` without errors or warnings.
- Full local verification passes 146 tests and package dry-run passes.
- Execution `EXE-20260807-007` was independently inspected, accepted, and closed with clean boundary, commit, worktree, and test evidence.
- Doctor now preserves rejected read-only machine evidence as audit history while continuing to reject executor claims of changed files.

Verified environments: GitHub-hosted Linux, macOS, and Windows runners with Node.js 20/22/24; local Windows with Node.js 24.18.0 and Python 3.12.10.

Release history: `0.1.0` remains immutable and available; `0.1.1` supersedes it with the doctor audit-history correction.
