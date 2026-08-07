# Current Status

Agent Project Control v0.1.0 MVP is closed. All planned Work Items are complete, including the Controller Skill, CLI, repository control-plane templates, controlled evaluation, and evidence-aligned release documentation.

Verification summary:

- 14 default governance scenarios pass without read-only workarounds.
- Node and Python example projects pass.
- Packed-package offline install, CLI help, and repository initialization pass.
- Release Execution `EXE-20260806-APC-RELEASE-01-A1` was independently inspected, accepted, and closed.
- Final control-plane retry `EXE-20260806-002` was accepted after preserving the failed A1 environment evidence; doctor is warning-free and takeover has no actionable work.
- Simplified Chinese editions now mirror every English-only Markdown document under `docs/zh-CN/`; localization coverage is enforced by an automated scenario test.
- GitHub/npm publication metadata, cross-platform CI, OIDC publishing, and bilingual release instructions are locally verified; public repository creation, hosted CI evidence, and npm authentication remain external release steps.

Verified environment: Windows, Node.js 24.18.0, Python 3.12.10. macOS and Linux remain unverified release environments.
