# Evidence policy

Evidence has two independent parts: machine facts collected from Git, worktrees, and registered tests; and an executor report containing claims. Machine facts always win when they conflict with claims.

Before acceptance, require the recorded commit to exist, the base relationship to match the mode, the expected worktree to exist and be clean for writes, actual changed files to stay within `allowedPaths` and outside `forbiddenPaths`, read-only executions to have zero changes from their exact baseline, and every required test to be recorded with a zero exit code.

Block acceptance for missing evidence, false or mismatched changed-file claims, failed or missing tests, boundary violations, forbidden paths, commit or base mismatch, dirty isolation, or read-only changes. `inspect` is advisory machine evaluation; the Controller still records exactly one independent decision. Never infer completion from prose alone.

For read-only collection, the Controller explicitly supplies only the bound Work Item and Execution Registry paths, including their `.bak` and `.lock` artifacts. Those Controller-owned persistence files are separated from executor changed-file evidence; the rest of the control directory remains visible, and exact HEAD/base matching still applies. This separation relies on the Controller being the sole authority allowed to write those files. Write executions receive no such filtering.
