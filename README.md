# Agent Project Control

[简体中文](docs/zh-CN/README.md)

Agent Project Control is a repository-local governance layer for coding-agent projects. It combines an Agent Skill, a Node.js CLI, and a versioned control-plane template so a controller can define bounded work, register executions, collect Git and test evidence, make an independent decision, and hand the project to a later controller without depending on chat history.

It is not a coding-agent runtime, an LLM launcher, an agent-to-agent messaging framework, a task tracker replacement, a web application, or a SaaS service. The CLI records and verifies facts; your current Codex, Claude Code, Cursor, or other coding environment still runs the agent.

## Requirements and installation

- Node.js 20 or newer, ESM, and npm
- Git available on `PATH`
- No database and no network access during normal CLI operation
- Runtime dependencies: [`yaml`](https://www.npmjs.com/package/yaml) and [`ajv`](https://www.npmjs.com/package/ajv)

Install the package in the repository you want to govern:

```sh
npm install --save-dev agent-project-control
npx agent-control init --dry-run
npx agent-control init
npx agent-control doctor
```

To install the exact 0.2.0 source tag from the public GitHub repository instead of npm:

```sh
npm install --save-dev github:kiera2004/agent-project-control#v0.2.0
npx agent-control init --dry-run
```

`init` requires a Git repository. It installs the control plane under `.agent-control/` by default; use `--control-dir <relative-path>` to select another repository-local directory. Dry-run reports the files without writing them. Initialization does not overwrite an existing control plane, reset a dirty worktree, or modify application source. This makes the same process suitable for a newly created Git repository and for an existing project; review and commit the generated governance files yourself.

## The governed workflow

Start every controller session with:

```sh
npx agent-control doctor
npx agent-control takeover
```

`doctor` validates configuration, schemas, Work Items, the Execution Registry, lifecycle rules, concurrency and isolation requirements, Git state, and the installed AGENTS rules. It is read-only. `takeover` reads the control plane plus bounded Git facts and reports active/ready/blocked work, unfinished verification, minimal `contextRefs`, and recommended next steps; it does not scan the repository source tree.

Create a Work Item as the smallest deliverable contract:

```sh
npx agent-control work-item create --from draft.yaml
npx agent-control work-item validate WI-AUTH-001
npx agent-control work-item show WI-AUTH-001
npx agent-control work-item ready
```

A Work Item keeps delivery status separate from assurance level. It declares dependencies, minimal context, allowed and forbidden paths, acceptance criteria, registered test commands, and rollback guidance. The CLI rejects duplicate IDs, missing or cyclic dependencies, repository path escapes, and overlapping active write scopes.

### Choose Minimal or Standard

Governance profiles are implemented for schema 0.2. Standard is the compatibility default: projects with no profile settings, schema 0.1 documents, and legacy Executions keep the full existing lifecycle without history rewriting. Configure an eligible project to prefer Minimal with:

```yaml
schemaVersion: "0.2"
governance:
  default: minimal
  minimum: minimal
```

A schema 0.2 Work Item may set `governanceProfile: standard`. The resolver applies project default, Work Item override, project minimum, and the non-disableable safety floor in that order.

Minimal saves time for one Agent and one writer making a bounded, low-risk change on the current attached branch. A successful Minimal flow creates no Execution:

```sh
npx agent-control work-item begin WI-DOCS-001
# invoke one native platform sub-agent
npx agent-control work-item finish WI-DOCS-001
```

Begin records profile/version, branch, HEAD, and dirty baseline. Finish exposes changed files and final dirty state, enforces path boundaries, and records optional checks. Without recorded verification, assurance remains `unverified` even when delivery advances; an Agent's completion claim cannot raise it.

Standard is automatically required for multiple or parallel writers, active writers, dependencies, overlapping or uncertain paths, authentication/credentials/database migration/CI/release/deployment/infrastructure areas, requested isolation/tests/Evidence/decisions, or a Standard minimum/override. Minimal stops before status advancement for a detached branch, unattributable or changing dirty baseline, boundary violation, failed check, new coordination, or policy drift. It preserves user files and requires a trustworthy Standard base or user authorization; it never resets work to force eligibility.

Standard registrations capture an immutable policy snapshot. Lifecycle commands use its captured versions and capabilities; retries get a new snapshot, while the old attempt remains history. doctor/takeover warn when an active snapshot falls below a raised current minimum, and acceptance requires a new compliant Execution. Lowering the minimum never weakens an active Execution.

The implemented scope was evaluated with deterministic local scenarios on one Windows host; see [Governance Profiles 0.2 Evaluation](docs/evaluations/governance-profiles-0.2.md). This is not production, commercial, real-user, macOS, Linux, or Enterprise validation. `enterprise` is unsupported and fails explicitly.

Version 0.2.0 packages this evaluated scope: backward-compatible 0.1/0.2 policy configuration, Minimal and Standard governance, immutable policy-resolution history and Standard Execution snapshots, bilingual documentation, and the profile-aware Skill workflow. It does not add Enterprise support or expand the validation claims above.

The following is the full Standard lifecycle.

Register a read-only execution against the exact current HEAD:

```sh
npx agent-control execution register --work-item WI-REVIEW-001 --mode read-only --runtime codex --base-commit <head>
```

Register a write execution with an isolated branch and worktree:

```sh
npx agent-control execution register --work-item WI-AUTH-001 --mode write --runtime codex --branch codex/wi-auth-001 --worktree C:/worktrees/wi-auth-001 --base-commit <head>
```

The controller then starts the registered execution and invokes the coding platform's native agent in the declared mode and scope. The agent returns a structured report but does not edit the Registry or make the controller decision.

```sh
npx agent-control execution start EXE-001
npx agent-control execution collect EXE-001 --summary "Implemented bounded change" --claimed-changed-file src/auth/callback.mjs
npx agent-control execution test EXE-001 -- npm test -- auth
npx agent-control execution inspect EXE-001
npx agent-control execution decide EXE-001 --accept --notes "Machine evidence and registered tests pass"
npx agent-control work-item set-status WI-AUTH-001 --delivery-status implemented --assurance-level integration_tested
npx agent-control work-item set-status WI-AUTH-001 --delivery-status integrated
npx agent-control execution close EXE-001
npx agent-control work-item set-status WI-AUTH-001 --delivery-status closed
```

Only exact commands listed in `requiredTests` can run. Arguments are passed as an array without constructing a shell string. Collection derives commit, changed files, untracked files, worktree state, base relationship, and boundary violations from Git. Inspection treats machine facts as authoritative over an executor's claimed file list. Failed tests, boundary or forbidden-path changes, bad isolation, dirty write worktrees, or any read-only change block acceptance.

For a rejected execution, close it without completing the Work Item. A retry preserves the original record and creates a new Execution ID:

```sh
npx agent-control execution decide EXE-001 --retry --notes "Fix boundary violation"
npx agent-control execution retry EXE-001 --branch codex/wi-auth-001-retry-1 --worktree C:/worktrees/wi-auth-001-retry-1 --base-commit <fresh-base-commit>
npx agent-control execution start <new-execution-id>
```

Read the new `executionId` from the retry command's JSON output. A write retry must use a fresh branch, a dedicated worktree, and the current intended base commit; it must never reuse or overwrite the old Execution record.

## Agent Skill

The packaged skill is in [`skill/`](skill/). Install or expose that directory using the skill mechanism supported by your coding platform. The Skill always runs doctor and takeover, resolves the effective profile, and then chooses either Minimal begin/finish with no Execution or the full Standard lifecycle. It defines automatic escalation/stops, progressive reference loading, authorization stops, evidence-limited assurance, and a standard handoff. It deliberately delegates validation, storage, Git facts, testing, and state transitions to the CLI instead of duplicating them in prompts.

The Skill should govern project takeover, task assignment, native sub-agent execution, parallel isolated work, execution review, and completion verification. It should not trigger for ordinary code explanation, simple questions, unrelated one-off examples, or other non-governance work.

## Architecture and stored data

```text
skill/SKILL.md + skill/references/
                 |
                 v
bin/agent-control.mjs -> src/cli/ -> src/core/
                                      |       \
                                      v        v
                                 src/storage/ src/git/
                                      |        |
                                      v        v
                              .agent-control/  Git
                                      |
                                      v
                          JSON Schema validation
```

The initialized control plane contains YAML configuration, roadmap, workstreams and quality gates; Markdown Work Items and status reporting; and one JSON Execution Registry. Work Item, Execution, Evidence, and Controller Decision are separate contracts. The Controller is the only Registry writer. Registry updates use a local file lock, validated temporary output, atomic replacement, and a last-known-valid backup with a schema-version migration entry point.

All Git subprocesses go through one client and receive argument arrays. Paths are normalized internally to `/`, checked against the repository root, and rejected if they escape through relative traversal, absolute paths where disallowed, or symbolic links. The tool never performs hard reset, checkout-based discard, forced branch/worktree removal, automatic merge, or push. It never recursively writes to or deletes a user home directory.

## Reproducible local demo

The repository includes tiny [Node.js](examples/node-project/) and [Python](examples/python-project/) projects used by the controlled validation suite:

```sh
npm ci
npm test
npm run check
npm pack --dry-run

npm --prefix examples/node-project test
cd examples/python-project
python -m unittest discover -s tests
cd ../..
```

For an end-to-end sandbox, create a temporary directory, run `git init`, add and commit one file, install this package, run `agent-control init`, add a Work Item whose `contextRefs`, paths, and registered tests point only at the sample, and follow the register-to-close lifecycle above. Keep write executions in a separate worktree. The scenario suite automates initialization, takeover, read-only and write executions, boundary/test/base/worktree failures, path conflicts, retry, false completion claims, and Skill non-trigger behavior.

This release run validated the controlled suite on Windows with Node.js 24.18.0 and Python 3.12.10. The package requires Node.js >=20, but this run did not execute the suite on macOS or Linux.

## Known limitations

- Storage is repository files; the first-version lock coordinates processes on one host only. There is no cloud database, distributed lock, or multi-repository dashboard.
- The CLI does not create or launch an LLM/coding agent. It does not provide agent messaging, unattended development, automatic merge, automatic push, or deployment.
- Governed concurrency is limited to registered executions with non-overlapping scopes and isolated write worktrees. The validation covers those governed scenarios, not arbitrary multi-agent runtimes.
- There is no web UI, user/role system, enterprise approval workflow, GitHub App, Jira/Linear integration, or hosted service.
- This release has local automated and controlled Codex-loop evidence only. It does not claim production, commercial, real-user, macOS, or Linux validation.
- Required tests are allowlisted commands and remain the project's responsibility; passing them is evidence, not proof that unspecified product behavior is correct.

## Maintainer release process

Every pull request and push to `main` runs `npm run check` and a package dry-run on Windows, macOS, and Linux with Node.js 20, 22, and 24. A green matrix is the evidence required before expanding the release's cross-platform claim.

The npm package uses Trusted Publishing with owner `kiera2004`, repository `agent-project-control`, workflow filename `publish.yml`, and permission to run `npm publish`. Do not commit an npm token, `.npmrc`, or other publishing credential, and do not publish this release from a maintainer workstation. The checked-in workflow uses GitHub OIDC with `id-token: write` and contains no long-lived npm credential.

For 0.2.0, keep `package.json` and `package-lock.json` at the same version, merge only after CI is green, then create the matching annotated tag and GitHub Release:

```sh
git tag -a v0.2.0 -m "Agent Project Control v0.2.0"
git push origin main
git push origin v0.2.0
gh release create v0.2.0 --verify-tag --generate-notes
```

Publishing the GitHub Release invokes `.github/workflows/publish.yml`. The workflow verifies that the release tag equals `v` plus the package version, reruns the complete checks, inspects the tarball, and publishes only when that exact npm version does not already exist. See the official [npm Trusted Publishing guide](https://docs.npmjs.com/trusted-publishers/) for the npm-side trust configuration.

## License

[MIT](LICENSE)
