# Governance Profiles 0.2 Evaluation

Chinese mirror: [简体中文](../zh-CN/evaluations/governance-profiles-0.2.md)

## Scope and environment

This evaluation covers repository-local Minimal and Standard governance behavior using deterministic fixtures and local commands. It used the available Windows development environment on 2026-08-07. No network, live service, credential, or production validation was performed. The report does not claim Enterprise or unobserved platform support.

## Scenario results

| Area | Result | Evidence |
| --- | --- | --- |
| Profile selection | Passed | Schema 0.2 selects Minimal; absent settings resolve to Standard. |
| Minimal delivery | Passed | A clean single-Agent change completes begin/finish without an Execution and remains `unverified`. |
| Selection floor | Passed | Project minimum clamps a weaker Work Item override to Standard. |
| Standard snapshot | Passed | A `schemaVersion: "0.2"` Execution persists an immutable, versioned policy snapshot. |
| Minimal escalation | Passed | Active writers, dependencies, path conflicts, and high-risk paths upgrade; dirty and detached baselines stop. |
| Standard safety | Passed | Boundary violations, failed tests, invalid commits, base mismatches, false completion claims, and policy drift block acceptance. |
| Retry | Passed | Prior history remains unchanged and the retry receives a fresh snapshot. |
| Enterprise | Passed as rejection | `enterprise` fails explicitly and is not implemented. |

## Example commands

| Command | Observed result |
| --- | --- |
| `npm test --prefix examples/node-project` | Passed: 1 test, 0 failures. |
| `python -c "import sys,unittest; sys.path.insert(0, 'examples/python-project'); suite=unittest.defaultTestLoader.discover('examples/python-project/tests'); result=unittest.TextTestRunner().run(suite); raise SystemExit(not result.wasSuccessful())"` | Passed from the repository root: 1 test, 0 failures. |
| `python -m unittest discover -s tests` | Passed independently from the `examples/python-project` working directory: 1 test, 0 failures. |

The root-safe command uses an explicit Python argument string and does not invoke a shell. The README-style command was also verified from its documented example-project working directory.

## Controlled Codex loop

The Controller supplied these sanitized lifecycle facts for the current APC implementation loop:

| Execution | Outcome at capture | Relevant fact |
| --- | --- | --- |
| `EXE-20260807-014` | `retry_required` | The first attempt was retained rather than overwritten. |
| `EXE-20260807-015` | `accepted` | The final core fix was independently accepted. |
| `EXE-20260807-016` | Current evaluation; decision pending | The `schemaVersion: "0.2"` Execution carries an immutable policy snapshot. |

Only identifiers, lifecycle outcomes, and the snapshot version are recorded. No absolute path, Agent identifier, environment value, secret, executor prose, or unrelated project history is included. The current Execution is not described as accepted before a Controller Decision exists.

## Conclusion

The deterministic governance scenarios and both example projects pass. The controlled loop demonstrates retained retry history plus a versioned snapshot. Final acceptance still requires the Controller's independent inspection and decision for the current evaluation Execution.
