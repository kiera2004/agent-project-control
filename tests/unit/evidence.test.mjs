import assert from "node:assert/strict";
import test from "node:test";

import {
  changedFileClaimsMatch,
  evaluateBoundaries,
  normalizeRepositoryPath,
  pathAllowed
} from "../../src/core/boundary.mjs";
import {
  collectExecutionEvidence,
  createEvidenceInspector,
  executeRegisteredTest,
  inspectEvidence,
  parseRegisteredCommand
} from "../../src/core/evidence.mjs";
import { resolveGovernancePolicy } from "../../src/core/governance-policy.mjs";

const NOW = () => new Date("2026-08-06T10:00:00.000Z");

function workItem(overrides = {}) {
  return {
    allowedPaths: ["src/**", "tests/*.test.mjs"],
    forbiddenPaths: ["src/private/**"],
    requiredTests: [],
    ...overrides
  };
}

function execution(overrides = {}) {
  return {
    mode: "write",
    branch: "codex/feature",
    worktree: "C:/worktrees/feature",
    baseCommit: "aaaaaaa",
    ...overrides
  };
}

function machineFacts(overrides = {}) {
  return {
    commit: "bbbbbbb",
    commitExists: true,
    actualChangedFiles: ["src/feature.mjs"],
    boundaryViolations: [],
    forbiddenPathViolations: [],
    baseCommitMatched: true,
    worktreeExists: true,
    worktreeClean: true,
    tests: [],
    ...overrides
  };
}

test("repository boundaries normalize slashes and enforce allowed and forbidden globs", () => {
  assert.equal(normalizeRepositoryPath("src\\nested\\file.mjs"), "src/nested/file.mjs");
  assert.equal(pathAllowed("src/nested/file.mjs", ["src/**"]), true);
  assert.equal(pathAllowed("tests/unit.test.mjs", ["tests/*.test.mjs"]), true);
  assert.equal(pathAllowed("tests/nested/unit.test.mjs", ["tests/*.test.mjs"]), false);
  assert.throws(() => normalizeRepositoryPath("../escape.mjs"), /unsafe segment/u);
  assert.throws(() => normalizeRepositoryPath("C:\\absolute.mjs"), /relative/u);

  assert.deepEqual(evaluateBoundaries({
    changedFiles: ["src\\private\\secret.mjs", "docs/readme.md", "src/ok.mjs"],
    allowedPaths: ["src/**"],
    forbiddenPaths: ["src/private/**"]
  }), {
    actualChangedFiles: ["docs/readme.md", "src/ok.mjs", "src/private/secret.mjs"],
    boundaryViolations: ["docs/readme.md"],
    forbiddenPathViolations: ["src/private/secret.mjs"]
  });
});

test("changed file claims compare normalized sets rather than trusting order", () => {
  assert.equal(changedFileClaimsMatch(["src/a.mjs", "src/b.mjs"], ["src\\b.mjs", "src/a.mjs"]), true);
  assert.equal(changedFileClaimsMatch(["src/a.mjs"], ["src/claimed.mjs"]), false);
  assert.equal(changedFileClaimsMatch(["src/a.mjs"], ["../invalid.mjs"]), false);
});

test("registered command parsing supports quoted tokens and preserves Windows paths", () => {
  assert.deepEqual(parseRegisteredCommand('"C:\\Program Files\\node.exe" -e "process.exit(0)"'), [
    "C:\\Program Files\\node.exe",
    "-e",
    "process.exit(0)"
  ]);
  assert.deepEqual(parseRegisteredCommand("npm test -- auth"), ["npm", "test", "--", "auth"]);
  assert.throws(() => parseRegisteredCommand('node "unterminated'), /unterminated/u);
});

test("test execution uses executable and arguments without a shell or environment recording", async () => {
  let invocation;
  const execFileImplementation = (executable, args, options, callback) => {
    invocation = { executable, args, options };
    callback(null, "", "");
  };
  const command = ["node", "-e", "console.log('safe'); rm -rf ignored"];
  const result = await executeRegisteredTest(command, {
    requiredTests: ['node -e "console.log(\'safe\'); rm -rf ignored"'],
    cwd: "C:/repo",
    now: NOW,
    execFileImplementation
  });

  assert.equal(invocation.executable, "node");
  assert.deepEqual(invocation.args, ["-e", "console.log('safe'); rm -rf ignored"]);
  assert.equal(invocation.options.shell, false);
  assert.equal("env" in invocation.options, false);
  assert.equal(result.status, "passed");
  assert.equal(result.exitCode, 0);
  assert.deepEqual(Object.keys(result), ["command", "exitCode", "startedAt", "finishedAt", "status"]);
});

test("unregistered commands and explicit shell executables are rejected before execution", async () => {
  let called = false;
  const execFileImplementation = () => { called = true; };
  await assert.rejects(executeRegisteredTest(["node", "other.mjs"], {
    requiredTests: ["node allowed.mjs"], execFileImplementation
  }), /not exactly registered/u);
  await assert.rejects(executeRegisteredTest(["sh", "-c", "echo unsafe"], {
    requiredTests: ['sh -c "echo unsafe"'], execFileImplementation
  }), /Shell executables/u);
  assert.equal(called, false);
});

test("collector rejects injected test results and inspector requires every registered test", async () => {
  const item = workItem({ requiredTests: ["node first.mjs", "node second.mjs"] });
  const baseInput = { execution: execution(), workItem: item };
  const facts = {
    async getWorktreeFact() { return { exists: true, clean: true, branch: "codex/feature" }; },
    async getRepositoryFacts() { return { head: "bbbbbbb" }; },
    async commitExists() { return true; },
    async getBaseCommitRelationship() {
      return { baseCommitExists: true, matched: true, mergeBase: "aaaaaaa" };
    },
    async getChangedFiles() { return []; }
  };
  await assert.rejects(collectExecutionEvidence(baseInput, {
    facts,
    testResults: [{
      command: ["node", "unregistered.mjs"], exitCode: 0,
      startedAt: NOW().toISOString(), finishedAt: NOW().toISOString()
    }]
  }), /not exactly registered/u);

  const inspection = inspectEvidence({
    execution: execution(),
    workItem: item,
    machineFacts: machineFacts({
      actualChangedFiles: [],
      tests: [{
        command: ["node", "first.mjs"], exitCode: 0,
        startedAt: NOW().toISOString(), finishedAt: NOW().toISOString()
      }]
    }),
    executorReport: { claimedChangedFiles: [] }
  });
  assert.deepEqual(inspection.verification, ["missing_required_test"]);
});

test("collector uses injected machine facts and never replaces them with executor claims", async () => {
  const evidence = await collectExecutionEvidence({ execution: execution(), workItem: workItem() }, {
    commit: "bbbbbbb",
    executorReport: {
      summary: "claimed done",
      claimedChangedFiles: ["src/claimed.mjs"],
      risks: [], unresolvedIssues: [], rollback: "revert"
    },
    facts: {
      async getWorktreeFact() { return { exists: true, clean: true, branch: "codex/feature" }; },
      async getRepositoryFacts() { return { head: "bbbbbbb" }; },
      async commitExists() { return true; },
      async getBaseCommitRelationship() {
        return { baseCommitExists: true, matched: true, mergeBase: "aaaaaaa" };
      },
      async getChangedFiles() { return ["src\\actual.mjs"]; }
    }
  });

  assert.deepEqual(evidence.machineFacts.actualChangedFiles, ["src/actual.mjs"]);
  assert.deepEqual(evidence.executorReport.claimedChangedFiles, ["src/claimed.mjs"]);
  assert.equal(inspectEvidence({ execution: execution(), ...evidence }).acceptable, false);
  assert.ok(inspectEvidence({ execution: execution(), ...evidence }).verification.includes("changed_file_claim_mismatch"));
});

test("inspector blocks every unsafe acceptance condition", () => {
  const unsafe = machineFacts({
    commitExists: false,
    baseCommitMatched: false,
    worktreeExists: false,
    worktreeClean: false,
    boundaryViolations: ["outside.mjs"],
    forbiddenPathViolations: ["src/private/secret.mjs"],
    tests: [{ command: ["node", "test.mjs"], exitCode: 1, startedAt: NOW().toISOString(), finishedAt: NOW().toISOString() }]
  });
  const inspection = inspectEvidence({
    execution: execution(),
    machineFacts: unsafe,
    executorReport: { claimedChangedFiles: ["src/feature.mjs"] }
  }, { policy: resolveGovernancePolicy() });
  assert.equal(inspection.acceptable, false);
  assert.deepEqual(inspection.verification, [
    "invalid_commit",
    "base_commit_mismatch",
    "worktree_missing_or_branch_mismatch",
    "dirty_or_mismatched_write_worktree",
    "boundary_violation",
    "forbidden_path_violation",
    "failed_test"
  ]);

  const readOnly = inspectEvidence({
    execution: { mode: "read-only" },
    machineFacts: machineFacts({ actualChangedFiles: ["src/changed.mjs"] }),
    executorReport: { claimedChangedFiles: ["src/changed.mjs"] }
  });
  assert.ok(readOnly.verification.includes("readonly_changed_files"));
});

test("evidence inspection rejects capability overrides that weaken Standard", () => {
  assert.throws(() => inspectEvidence({
    execution: execution(),
    machineFacts: machineFacts({ commitExists: false }),
    executorReport: { claimedChangedFiles: ["src/feature.mjs"] }
  }, {
    policy: {
      profile: "standard",
      capabilities: { commitExistenceRequired: false }
    }
  }), /capability overrides are not supported/u);
});

test("evidence inspection follows a lifecycle-provided historical snapshot policy", () => {
  const historical = structuredClone(resolveGovernancePolicy("standard"));
  historical.profileVersion = "0.1.0-historical";
  historical.capabilities.passingTestsRequired = false;

  const inspection = createEvidenceInspector({ claimedChangedFiles: ["src/feature.mjs"] })({
    execution: execution(),
    workItem: workItem({ requiredTests: ["node test.mjs"] }),
    machineFacts: machineFacts({
      tests: [{
        command: ["node", "test.mjs"],
        exitCode: 1,
        startedAt: NOW().toISOString(),
        finishedAt: NOW().toISOString()
      }]
    })
  }, historical);

  assert.equal(inspection.acceptable, true);
  assert.equal(inspection.verification.includes("failed_test"), false);
});
