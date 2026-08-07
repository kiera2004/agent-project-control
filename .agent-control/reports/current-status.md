# Current Status

Agent Project Control v0.1.0 is publicly released and the MVP is closed. All planned implementation, evaluation, documentation, and publication Work Items are complete.

Verification summary:

- The public repository is available at `https://github.com/kiera2004/agent-project-control`.
- npm package `agent-project-control@0.1.0` is public and resolves from the npm registry.
- GitHub Release `v0.1.0` points to commit `6b1f7d59e35457f6145da9aec377696e89214543`.
- GitHub CI passes on Linux, macOS, and Windows with Node.js 20, 22, and 24.
- The release workflow validates the tag, package, tests, and existing registry version.
- GitHub OIDC Trusted Publishing is configured for `.github/workflows/publish.yml`; no npm token is stored in the repository.
- Fresh Node/npm and Python/GitHub consumer repositories both installed the CLI, initialized the control plane, passed `doctor`, and passed their example tests.
- Full local verification passes 144 tests; package dry-run contains the intended public runtime and bilingual documentation.
- Execution `EXE-20260807-005` was independently inspected, accepted, and closed. The failed first hosted-CI attempt remains preserved as historical evidence in `EXE-20260807-003`.

Verified environments: GitHub-hosted Linux, macOS, and Windows runners with Node.js 20/22/24; local Windows with Node.js 24.18.0 and Python 3.12.10.

Known limitation: npm releases are immutable. If `0.1.0` must be withdrawn, deprecate it and publish a corrected higher version.
