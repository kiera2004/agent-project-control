import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { promisify } from "node:util";
import test from "node:test";

import {
  collectExecutionEvidence,
  executeRegisteredTest,
  inspectEvidence
} from "../../src/core/evidence.mjs";

const execFileAsync = promisify(execFile);

async function git(cwd, args) {
  const result = await execFileAsync("git", args, { cwd, encoding: "utf8", windowsHide: true });
  return result.stdout.trim();
}

async function createFixture(t) {
  const fixtureRoot = await mkdtemp(join(tmpdir(), "agent-control-evidence-"));
  const repository = join(fixtureRoot, "repository");
  const worktree = join(fixtureRoot, "worktree");
  await mkdir(repository);
  t.after(() => rm(fixtureRoot, { recursive: true, force: true }));
  await git(repository, ["init", "--initial-branch=main"]);
  await git(repository, ["config", "user.name", "Evidence Tests"]);
  await git(repository, ["config", "user.email", "evidence@example.invalid"]);
  await mkdir(join(repository, "src"));
  await writeFile(join(repository, "src", "initial.mjs"), "export default 1;\n", "utf8");
  await git(repository, ["add", "src/initial.mjs"]);
  await git(repository, ["commit", "-m", "initial"]);
  const baseCommit = await git(repository, ["rev-parse", "HEAD"]);
  await git(repository, ["worktree", "add", "-b", "codex/evidence", worktree]);
  return { repository, worktree, baseCommit };
}

function execution(fixture, overrides = {}) {
  return {
    mode: "write",
    branch: "codex/evidence",
    worktree: fixture.worktree,
    baseCommit: fixture.baseCommit,
    ...overrides
  };
}

function workItem(overrides = {}) {
  return {
    allowedPaths: ["src/allowed/**"],
    forbiddenPaths: ["src/secret/**"],
    requiredTests: [],
    ...overrides
  };
}

function report(files) {
  return { summary: "done", claimedChangedFiles: files, risks: [], unresolvedIssues: [], rollback: "revert" };
}

async function commitFile(fixture, relativePath, contents = "export default true;\n") {
  const absolutePath = join(fixture.worktree, ...relativePath.split("/"));
  await mkdir(dirname(absolutePath), { recursive: true });
  await writeFile(absolutePath, contents, "utf8");
  await git(fixture.worktree, ["add", relativePath]);
  await git(fixture.worktree, ["commit", "-m", `add ${relativePath}`]);
  return git(fixture.worktree, ["rev-parse", "HEAD"]);
}

test("real Git evidence accepts a clean isolated write with exact claims", async (t) => {
  const fixture = await createFixture(t);
  const commit = await commitFile(fixture, "src/allowed/feature.mjs");
  const evidence = await collectExecutionEvidence({ execution: execution(fixture), workItem: workItem() }, {
    repositoryCwd: fixture.repository,
    executorReport: report(["src/allowed/feature.mjs"])
  });

  assert.equal(evidence.machineFacts.commit, commit);
  assert.equal(evidence.machineFacts.commitExists, true);
  assert.equal(evidence.machineFacts.baseCommitMatched, true);
  assert.equal(evidence.machineFacts.worktreeExists, true);
  assert.equal(evidence.machineFacts.worktreeClean, true);
  assert.deepEqual(evidence.machineFacts.actualChangedFiles, ["src/allowed/feature.mjs"]);
  assert.deepEqual(inspectEvidence({ execution: execution(fixture), ...evidence }), {
    acceptable: true,
    verification: ["machine_evidence_passed"]
  });
});

test("fake commits and wrong base relationships are machine-detected", async (t) => {
  const fixture = await createFixture(t);
  const secondCommit = await commitFile(fixture, "src/allowed/second.mjs");
  const fakeEvidence = await collectExecutionEvidence({ execution: execution(fixture), workItem: workItem() }, {
    repositoryCwd: fixture.repository,
    commit: "0000000000000000000000000000000000000000",
    executorReport: report([])
  });
  assert.equal(fakeEvidence.machineFacts.commitExists, false);
  assert.ok(inspectEvidence({ execution: execution(fixture), ...fakeEvidence }).verification.includes("invalid_commit"));

  const wrongBaseExecution = execution(fixture, { baseCommit: secondCommit });
  const wrongBase = await collectExecutionEvidence({ execution: wrongBaseExecution, workItem: workItem() }, {
    repositoryCwd: fixture.repository,
    commit: fixture.baseCommit,
    executorReport: report(["src/allowed/second.mjs"])
  });
  assert.equal(wrongBase.machineFacts.baseCommitMatched, false);
  assert.ok(inspectEvidence({ execution: wrongBaseExecution, ...wrongBase }).verification.includes("base_commit_mismatch"));
});

test("boundary, forbidden path, dirty worktree, and false claims all block acceptance", async (t) => {
  const fixture = await createFixture(t);
  await commitFile(fixture, "src/secret/token.mjs");
  await writeFile(join(fixture.worktree, "outside.txt"), "dirty\n", "utf8");
  const evidence = await collectExecutionEvidence({ execution: execution(fixture), workItem: workItem() }, {
    repositoryCwd: fixture.repository,
    executorReport: report(["src/claimed.mjs"])
  });
  const inspection = inspectEvidence({ execution: execution(fixture), ...evidence });

  assert.deepEqual(evidence.machineFacts.actualChangedFiles, ["outside.txt", "src/secret/token.mjs"]);
  assert.deepEqual(evidence.machineFacts.boundaryViolations, ["outside.txt", "src/secret/token.mjs"]);
  assert.deepEqual(evidence.machineFacts.forbiddenPathViolations, ["src/secret/token.mjs"]);
  assert.equal(evidence.machineFacts.worktreeClean, false);
  assert.equal(inspection.acceptable, false);
  assert.ok(inspection.verification.includes("dirty_or_mismatched_write_worktree"));
  assert.ok(inspection.verification.includes("changed_file_claim_mismatch"));
});

test("required tests execute as argument arrays and failed exits block inspection", async () => {
  const source = "process.exit(7)";
  const registered = `"${process.execPath}" -e "${source}"`;
  const result = await executeRegisteredTest([process.execPath, "-e", source], {
    requiredTests: [registered]
  });
  assert.equal(result.exitCode, 7);
  assert.equal(result.status, "failed");

  const inspection = inspectEvidence({
    execution: { mode: "write" },
    machineFacts: {
      commit: "abcdef1", commitExists: true, actualChangedFiles: [], boundaryViolations: [],
      forbiddenPathViolations: [], baseCommitMatched: true, worktreeExists: true, worktreeClean: true,
      tests: [{ command: result.command, exitCode: result.exitCode, startedAt: result.startedAt, finishedAt: result.finishedAt }]
    },
    executorReport: { claimedChangedFiles: [] }
  });
  assert.deepEqual(inspection.verification, ["failed_test"]);
});
