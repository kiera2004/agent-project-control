import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const cli = path.join(repositoryRoot, "bin", "agent-control.mjs");
const testRunner = path.join(repositoryRoot, "tests", "test-runner.mjs");

function run(command, args, cwd, options = {}) {
  const result = spawnSync(command, args, {
    cwd,
    encoding: "utf8",
    shell: false,
    timeout: 30_000,
  });
  if (options.expectFailure) {
    assert.notEqual(result.status, 0, `${command} unexpectedly succeeded\n${result.stdout}`);
  } else {
    assert.equal(result.status, 0, `${command} failed\n${result.stdout}\n${result.stderr}`);
  }
  return result;
}

function git(cwd, ...args) {
  return run("git", args, cwd).stdout.trim();
}

function control(cwd, ...args) {
  return run(process.execPath, [cli, ...args], cwd);
}

function parseJson(result) {
  return JSON.parse(result.stdout);
}

async function newRepository() {
  const parent = await mkdtemp(path.join(tmpdir(), "apc-eval-"));
  const repo = path.join(parent, "repository");
  await mkdir(repo);
  git(repo, "init", "-q");
  git(repo, "config", "user.name", "APC Scenario");
  git(repo, "config", "user.email", "apc-scenario@example.invalid");
  await writeFile(path.join(repo, "README.md"), "# Scenario repository\n", "utf8");
  git(repo, "add", "README.md");
  git(repo, "commit", "-qm", "initial fixture");
  return { parent, repo };
}

function workItemText({
  id = "WI-EVAL-001",
  allowedPaths = ["src/**", "tests/**"],
  forbiddenPaths = ["secrets/**"],
  requiredTests = [],
  dependencies = [],
} = {}) {
  const yamlList = (values) =>
    values.length === 0 ? "[]" : `\n${values.map((value) => `  - ${JSON.stringify(value)}`).join("\n")}`;
  return `---
schemaVersion: "0.1"
id: ${id}
title: Controlled scenario ${id}
deliveryStatus: ready
assuranceLevel: unverified
workstreamId: general
locked: false
objective: Exercise one isolated governance scenario
nonGoals: []
dependencies: ${yamlList(dependencies)}
contextRefs:
  - README.md
allowedPaths: ${yamlList(allowedPaths)}
forbiddenPaths: ${yamlList(forbiddenPaths)}
acceptanceCriteria:
  - Machine facts determine the result
requiredTests: ${yamlList(requiredTests)}
rollback:
  strategy: revert_commit
---

# Scenario
`;
}

async function initialize(repo) {
  control(repo, "init");
}

async function addWorkItem(repo, options = {}) {
  const id = options.id ?? "WI-EVAL-001";
  await writeFile(
    path.join(repo, ".agent-control", "work-items", `${id}.md`),
    workItemText(options),
    "utf8",
  );
  return id;
}

function commitAll(repo, message = "configure control plane") {
  git(repo, "add", "-A");
  git(repo, "commit", "-qm", message);
  return git(repo, "rev-parse", "HEAD");
}

function registerReadOnly(repo, id, baseCommit) {
  return parseJson(
    control(
      repo,
      "execution",
      "register",
      "--work-item",
      id,
      "--mode",
      "read-only",
      "--runtime",
      "codex",
      "--base-commit",
      baseCommit,
    ),
  );
}

function createWriteExecution(repo, parent, id, baseCommit, suffix = "a1") {
  const branch = `codex/${id.toLowerCase()}-${suffix}`;
  const worktree = path.join(parent, `worktree-${suffix}`);
  git(repo, "worktree", "add", "-q", "-b", branch, worktree, baseCommit);
  const execution = parseJson(
    control(
      repo,
      "execution",
      "register",
      "--work-item",
      id,
      "--mode",
      "write",
      "--runtime",
      "codex",
      "--branch",
      branch,
      "--worktree",
      worktree,
      "--base-commit",
      baseCommit,
    ),
  );
  return { branch, execution, worktree };
}

function startAndCollect(repo, executionId, ...reportArgs) {
  control(repo, "execution", "start", executionId);
  return parseJson(control(repo, "execution", "collect", executionId, ...reportArgs));
}

function acceptanceFails(repo, executionId) {
  control(repo, "execution", "inspect", executionId);
  return run(
    process.execPath,
    [cli, "execution", "decide", executionId, "--accept", "--notes", "scenario acceptance probe"],
    repo,
    { expectFailure: true },
  );
}

test("1. new project initialization", async () => {
  const { repo } = await newRepository();
  const dryRun = control(repo, "init", "--dry-run").stdout;
  assert.match(dryRun, /config\.yaml/);
  await initialize(repo);
  assert.match(await readFile(path.join(repo, ".agent-control", "config.yaml"), "utf8"), /schemaVersion/);

  run(process.execPath, ["--test"], path.join(repositoryRoot, "examples", "node-project"));
  const pythonProject = path.join(repositoryRoot, "examples", "python-project");
  const candidates = process.platform === "win32"
    ? [["py", ["-3"]], ["python", []], ["python3", []]]
    : [["python3", []], ["python", []], ["py", ["-3"]]];
  let pythonResult = null;
  for (const [command, prefix] of candidates) {
    const candidate = spawnSync(command, [...prefix, "-m", "unittest", "discover", "-s", "tests"], {
      cwd: pythonProject,
      encoding: "utf8",
      shell: false,
      timeout: 30_000,
    });
    if (!candidate.error) {
      pythonResult = candidate;
      break;
    }
  }
  assert.ok(pythonResult, "No common Python executable was available");
  assert.equal(pythonResult.status, 0, pythonResult.stderr);
});

test("2. existing project initialization preserves content", async () => {
  const { repo } = await newRepository();
  await writeFile(path.join(repo, "user-owned.txt"), "keep me\n", "utf8");
  await initialize(repo);
  const second = run(process.execPath, [cli, "init"], repo);
  assert.match(`${second.stdout}${second.stderr}`, /already exists|control plane/i);
  assert.equal(await readFile(path.join(repo, "user-owned.txt"), "utf8"), "keep me\n");
});

test("3. new Controller takeover reports repository facts", async () => {
  const { repo } = await newRepository();
  await initialize(repo);
  await addWorkItem(repo);
  commitAll(repo);
  const takeover = parseJson(control(repo, "takeover", "--json"));
  assert.equal(takeover.git.dirty, false);
  assert.ok(takeover.workItems.readyToStart.some((item) => item.id === "WI-EVAL-001"));
  assert.deepEqual(takeover.contextRefs, ["README.md"]);
});

test("4. normal read-only execution returns clean machine evidence", async () => {
  const { repo } = await newRepository();
  await initialize(repo);
  const id = await addWorkItem(repo, { allowedPaths: [] });
  await writeFile(
    path.join(repo, ".gitignore"),
    ".agent-control/execution-registry.json\n.agent-control/execution-registry.json.bak\n",
    "utf8",
  );
  const head = commitAll(repo);
  const execution = registerReadOnly(repo, id, head);
  const collected = startAndCollect(repo, execution.executionId, "--summary", "Read-only review complete");
  assert.deepEqual(collected.evidence.machineFacts.actualChangedFiles, []);
  assert.equal(collected.evidence.machineFacts.baseCommitMatched, true);
  control(repo, "execution", "inspect", execution.executionId);
  control(repo, "execution", "decide", execution.executionId, "--accept", "--notes", "clean read-only evidence");
});

test("5. normal isolated write execution is accepted by inspection", async () => {
  const { parent, repo } = await newRepository();
  await initialize(repo);
  const id = await addWorkItem(repo);
  const head = commitAll(repo);
  const { execution, worktree } = createWriteExecution(repo, parent, id, head);
  await mkdir(path.join(worktree, "src"));
  await writeFile(path.join(worktree, "src", "feature.mjs"), "export const ready = true;\n", "utf8");
  git(worktree, "add", "src/feature.mjs");
  git(worktree, "commit", "-qm", "implement isolated fixture");
  const collected = startAndCollect(repo, execution.executionId, "--claimed-changed-file", "src/feature.mjs");
  assert.deepEqual(collected.evidence.machineFacts.actualChangedFiles, ["src/feature.mjs"]);
  control(repo, "execution", "inspect", execution.executionId);
  control(repo, "execution", "decide", execution.executionId, "--accept", "--notes", "clean isolated write");
});

test("6. path boundary violation blocks acceptance", async () => {
  const { parent, repo } = await newRepository();
  await initialize(repo);
  const id = await addWorkItem(repo, { allowedPaths: ["src/**"], forbiddenPaths: ["secrets/**"] });
  const head = commitAll(repo);
  const { execution, worktree } = createWriteExecution(repo, parent, id, head);
  await mkdir(path.join(worktree, "secrets"));
  await writeFile(path.join(worktree, "secrets", "leak.txt"), "synthetic fixture only\n", "utf8");
  git(worktree, "add", "secrets/leak.txt");
  git(worktree, "commit", "-qm", "create forbidden fixture");
  const collected = startAndCollect(repo, execution.executionId);
  assert.ok(collected.evidence.machineFacts.boundaryViolations.length > 0);
  assert.ok(collected.evidence.machineFacts.forbiddenPathViolations.length > 0);
  acceptanceFails(repo, execution.executionId);
});

test("7. failed registered test blocks acceptance", async () => {
  const { parent, repo } = await newRepository();
  await initialize(repo);
  const command = "node -e process.exit(7)";
  const id = await addWorkItem(repo, { requiredTests: [command] });
  const head = commitAll(repo);
  const { execution } = createWriteExecution(repo, parent, id, head);
  control(repo, "execution", "start", execution.executionId);
  const tested = parseJson(control(repo, "execution", "test", execution.executionId, "--", "node", "-e", "process.exit(7)"));
  assert.equal(tested.testRuns.at(-1).exitCode, 7);
  control(repo, "execution", "collect", execution.executionId);
  acceptanceFails(repo, execution.executionId);
});

test("8. nonexistent commit is rejected", async () => {
  const { repo } = await newRepository();
  await initialize(repo);
  const id = await addWorkItem(repo, { allowedPaths: [] });
  commitAll(repo);
  const execution = parseJson(control(repo, "execution", "register", "--work-item", id, "--mode", "read-only", "--runtime", "codex", "--base-commit", "0000000000000000000000000000000000000000"));
  control(repo, "execution", "start", execution.executionId);
  const result = spawnSync(process.execPath, [cli, "execution", "collect", execution.executionId], {
    cwd: repo,
    encoding: "utf8",
    shell: false,
    timeout: 30_000,
  });
  if (result.status === 0) {
    const collected = parseJson(result);
    assert.equal(
      collected.evidence.machineFacts.commitExists && collected.evidence.machineFacts.baseCommitMatched,
      false,
    );
    acceptanceFails(repo, execution.executionId);
  } else {
    assert.match(`${result.stdout}${result.stderr}`, /commit|base|revision|unknown/i);
  }
});

test("9. wrong baseCommit relationship blocks write evidence", async () => {
  const { parent, repo } = await newRepository();
  const initial = git(repo, "rev-parse", "HEAD");
  await initialize(repo);
  const id = await addWorkItem(repo);
  const current = commitAll(repo);
  const tree = git(repo, "rev-parse", `${initial}^{tree}`);
  const divergent = run("git", ["commit-tree", tree, "-p", initial, "-m", "divergent base"], repo).stdout.trim();
  const branch = "codex/wi-eval-wrong-base";
  const worktree = path.join(parent, "worktree-wrong-base");
  git(repo, "worktree", "add", "-q", "-b", branch, worktree, current);
  const execution = parseJson(control(repo, "execution", "register", "--work-item", id, "--mode", "write", "--runtime", "codex", "--branch", branch, "--worktree", worktree, "--base-commit", divergent));
  await mkdir(path.join(worktree, "src"));
  await writeFile(path.join(worktree, "src", "old-base.mjs"), "export default true;\n", "utf8");
  git(worktree, "add", "src/old-base.mjs");
  git(worktree, "commit", "-qm", "work from wrong base");
  const collected = startAndCollect(repo, execution.executionId);
  assert.equal(collected.evidence.machineFacts.baseCommitMatched, false);
  acceptanceFails(repo, execution.executionId);
});

test("10. dirty worktree blocks write acceptance", async () => {
  const { parent, repo } = await newRepository();
  await initialize(repo);
  const id = await addWorkItem(repo);
  const head = commitAll(repo);
  const { execution, worktree } = createWriteExecution(repo, parent, id, head);
  await mkdir(path.join(worktree, "src"));
  await writeFile(path.join(worktree, "src", "dirty.mjs"), "export default true;\n", "utf8");
  const collected = startAndCollect(repo, execution.executionId);
  assert.equal(collected.evidence.machineFacts.worktreeClean, false);
  acceptanceFails(repo, execution.executionId);
});

test("11. overlapping active write paths are rejected", async () => {
  const { parent, repo } = await newRepository();
  await initialize(repo);
  const first = await addWorkItem(repo, { id: "WI-EVAL-ONE", allowedPaths: ["src/shared/**"] });
  const second = await addWorkItem(repo, { id: "WI-EVAL-TWO", allowedPaths: ["src/shared/**"] });
  const head = commitAll(repo);
  createWriteExecution(repo, parent, first, head, "one");
  const branch = "codex/wi-eval-two";
  const worktree = path.join(parent, "worktree-two");
  git(repo, "worktree", "add", "-q", "-b", branch, worktree, head);
  const result = run(process.execPath, [cli, "execution", "register", "--work-item", second, "--mode", "write", "--runtime", "codex", "--branch", branch, "--worktree", worktree, "--base-commit", head], repo, { expectFailure: true });
  assert.match(`${result.stdout}${result.stderr}`, /conflict|overlap|active/i);
});

test("12. execution failure retry creates a new immutable ID", async () => {
  const { repo } = await newRepository();
  await initialize(repo);
  const command = "node -e process.exit(7)";
  const id = await addWorkItem(repo, { allowedPaths: [], requiredTests: [command] });
  const head = commitAll(repo);
  const original = registerReadOnly(repo, id, head);
  control(repo, "execution", "start", original.executionId);
  const tested = parseJson(control(repo, "execution", "test", original.executionId, "--", "node", "-e", "process.exit(7)"));
  assert.equal(tested.testRuns.at(-1).exitCode, 7);
  control(repo, "execution", "collect", original.executionId);
  control(repo, "execution", "decide", original.executionId, "--retry", "--notes", "Claim disagrees with Git facts");
  const retried = parseJson(control(repo, "execution", "retry", original.executionId, "--base-commit", head));
  assert.notEqual(retried.executionId, original.executionId);
  const registry = JSON.parse(await readFile(path.join(repo, ".agent-control", "execution-registry.json"), "utf8"));
  const originalAfter = registry.executions.find((entry) => entry.executionId === original.executionId);
  assert.equal(originalAfter.controllerDecision.status, "retry_required");
  assert.ok(registry.executions.some((entry) => entry.executionId === retried.executionId));
});

test("13. Agent false completion claim loses to Git facts", async () => {
  const { repo } = await newRepository();
  await initialize(repo);
  const id = await addWorkItem(repo, { allowedPaths: [] });
  const head = commitAll(repo);
  const execution = registerReadOnly(repo, id, head);
  control(repo, "execution", "start", execution.executionId);
  const falseClaim = run(process.execPath, [cli, "execution", "collect", execution.executionId, "--summary", "Everything changed", "--claimed-changed-file", "src/imaginary.mjs"], repo, { expectFailure: true });
  assert.match(`${falseClaim.stdout}${falseClaim.stderr}`, /claimedChangedFiles|read-only|validation/i);

  const fixture = JSON.parse(await readFile(path.join(repositoryRoot, "tests", "fixtures", "real-codex-loop.json"), "utf8"));
  assert.equal(fixture.schemaVersion, "0.1");
  assert.match(fixture.workItemId, /^APC-/);
  assert.match(fixture.executionId, /^EXE-/);
  assert.equal(fixture.executionStatus, "closed");
  assert.equal(fixture.controllerDecisionStatus, "accepted");
  assert.equal(fixture.machineFacts.commitExists, true);
  assert.deepEqual(fixture.machineFacts.boundaryViolations, []);
  assert.deepEqual(fixture.machineFacts.forbiddenPathViolations, []);
  assert.ok(fixture.machineFacts.tests.every((entry) => Array.isArray(entry.command) && Number.isInteger(entry.exitCode)));
  const serialized = JSON.stringify(fixture);
  for (const key of ["agentId", "worktree", "environment", "secret", "token", "password", "executorReport", "transitions"]) {
    assert.doesNotMatch(serialized, new RegExp(`\\"${key}\\"`, "i"));
  }
  assert.doesNotMatch(serialized, /[A-Z]:[\\/]|\/Users\/|\\\\Users\\/i);
});

test("14. non-governance prompt does not trigger the Skill", async () => {
  const skill = await readFile(path.join(repositoryRoot, "skill", "SKILL.md"), "utf8");
  const description = skill.match(/^description:\s*(.+)$/m)?.[1] ?? "";
  assert.match(description, /Do not use for explaining code, simple questions/);
  const nonGovernancePrompts = [
    "Explain what this regular expression means.",
    "What is the capital of France?",
    "Show a one-off JavaScript array example.",
  ];
  const governanceTriggers = /take over|continue.*project|recover.*project|create.*Work Item|assign.*task|sub-agent|verify.*complete/i;
  for (const prompt of nonGovernancePrompts) {
    assert.equal(governanceTriggers.test(prompt), false, prompt);
  }

  const outside = run(process.execPath, [testRunner, "../outside-tests"], repositoryRoot, {
    expectFailure: true,
  });
  assert.match(outside.stderr, /inside the repository/i);
  const missing = run(process.execPath, [testRunner, "tests/does-not-exist"], repositoryRoot, {
    expectFailure: true,
  });
  assert.match(missing.stderr, /does not exist/i);
});
