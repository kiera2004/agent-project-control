import { execFile } from "node:child_process";
import { access } from "node:fs/promises";
import { basename, dirname, join } from "node:path";

import { getChangedFiles } from "../git/diff-facts.mjs";
import {
  commitExists,
  getBaseCommitRelationship,
  getRepositoryFacts
} from "../git/repository-facts.mjs";
import { getWorktreeFact } from "../git/worktree-facts.mjs";
import {
  changedFileClaimsMatch,
  evaluateBoundaries,
  normalizeRepositoryPath
} from "./boundary.mjs";
import { resolveGovernancePolicy } from "./governance-policy.mjs";

const SHELL_EXECUTABLES = new Set(["bash", "cmd", "cmd.exe", "dash", "fish", "ksh", "powershell", "powershell.exe", "pwsh", "pwsh.exe", "sh", "zsh"]);

function timestamp(now) {
  const value = typeof now === "function" ? now() : now ?? new Date();
  return (value instanceof Date ? value : new Date(value)).toISOString();
}

function assertCommandTokens(command) {
  if (!Array.isArray(command) || command.length === 0 || command.some((token) => typeof token !== "string" || token.length === 0 || token.includes("\0"))) {
    throw new TypeError("Test command must be a non-empty argument array without NUL bytes");
  }
  if (SHELL_EXECUTABLES.has(basename(command[0]).toLowerCase())) {
    throw new Error(`Shell executables are not allowed for required tests: ${command[0]}`);
  }
  return command;
}

export function parseRegisteredCommand(command) {
  if (typeof command !== "string" || command.trim() === "") {
    throw new TypeError("Registered test command must be a non-empty string");
  }
  const tokens = [];
  let token = "";
  let quote = null;
  let tokenStarted = false;

  for (let index = 0; index < command.length; index += 1) {
    const character = command[index];
    if (quote) {
      if (character === quote) {
        quote = null;
      } else if (character === "\\" && command[index + 1] === quote) {
        token += quote;
        index += 1;
      } else {
        token += character;
      }
      tokenStarted = true;
    } else if (character === "\"" || character === "'") {
      quote = character;
      tokenStarted = true;
    } else if (/\s/u.test(character)) {
      if (tokenStarted) {
        tokens.push(token);
        token = "";
        tokenStarted = false;
      }
    } else if (character === "\\" && /[\s\\"']/u.test(command[index + 1] ?? "")) {
      token += command[index + 1];
      index += 1;
      tokenStarted = true;
    } else {
      token += character;
      tokenStarted = true;
    }
  }

  if (quote) {
    throw new Error("Registered test command has an unterminated quote");
  }
  if (tokenStarted) {
    tokens.push(token);
  }
  return assertCommandTokens(tokens);
}

function commandsEqual(left, right) {
  return left.length === right.length && left.every((token, index) => token === right[index]);
}

export function assertRegisteredTestCommand(command, requiredTests) {
  const tokens = assertCommandTokens(command);
  const matched = requiredTests.some((registered) => commandsEqual(tokens, parseRegisteredCommand(registered)));
  if (!matched) {
    throw new Error("Test command is not exactly registered in Work Item requiredTests");
  }
  return [...tokens];
}

function executeFile(execFileImplementation, executable, args, options) {
  return new Promise((resolve) => {
    execFileImplementation(executable, args, options, (error) => {
      if (!error) {
        resolve(0);
        return;
      }
      resolve(typeof error.code === "number" ? error.code : 1);
    });
  });
}

async function safeExecutable(command) {
  const executableName = basename(command[0]).toLowerCase();
  if (process.platform !== "win32" || !["npm", "npm.cmd"].includes(executableName)) {
    return { executable: command[0], args: command.slice(1) };
  }
  const npmCli = join(dirname(process.execPath), "node_modules", "npm", "bin", "npm-cli.js");
  await access(npmCli);
  return { executable: process.execPath, args: [npmCli, ...command.slice(1)] };
}

export async function executeRegisteredTest(command, {
  requiredTests,
  cwd,
  now,
  execFileImplementation = execFile
} = {}) {
  const tokens = assertRegisteredTestCommand(command, requiredTests);
  const invocation = await safeExecutable(tokens);
  const startedAt = timestamp(now);
  const exitCode = await executeFile(execFileImplementation, invocation.executable, invocation.args, {
    cwd,
    encoding: "utf8",
    maxBuffer: 10 * 1024 * 1024,
    shell: false,
    windowsHide: true
  });
  const finishedAt = timestamp(now);
  return {
    command: tokens,
    exitCode,
    startedAt,
    finishedAt,
    status: exitCode === 0 ? "passed" : "failed"
  };
}

function evidenceTestRecord(testResult) {
  return {
    command: [...testResult.command],
    exitCode: testResult.exitCode,
    startedAt: testResult.startedAt,
    finishedAt: testResult.finishedAt
  };
}

function normalizeExecutorReport(report = {}) {
  return {
    summary: report.summary ?? "",
    claimedChangedFiles: (report.claimedChangedFiles ?? []).map(normalizeRepositoryPath),
    risks: [...(report.risks ?? [])],
    unresolvedIssues: [...(report.unresolvedIssues ?? [])],
    rollback: report.rollback ?? ""
  };
}

const DEFAULT_FACTS = Object.freeze({
  commitExists,
  getBaseCommitRelationship,
  getChangedFiles,
  getRepositoryFacts,
  getWorktreeFact
});

export async function collectExecutionEvidence({ execution, workItem }, {
  repositoryCwd,
  commit,
  executorReport,
  controllerOwnedPaths = [],
  testCommands = [],
  testResults,
  now,
  execFileImplementation,
  facts = DEFAULT_FACTS
} = {}) {
  const normalizedControllerOwnedPaths = new Set(controllerOwnedPaths.map(normalizeRepositoryPath));
  const completedTests = (testResults ?? execution.testRuns ?? []).map((result) => ({
    ...result,
    command: assertRegisteredTestCommand(result.command, workItem.requiredTests)
  }));
  for (const command of testCommands) {
    completedTests.push(await executeRegisteredTest(command, {
      requiredTests: workItem.requiredTests,
      cwd: execution.mode === "write" ? execution.worktree : repositoryCwd,
      now,
      execFileImplementation
    }));
  }

  let machineCommit = null;
  let machineCommitExists = false;
  let changedFiles = [];
  let baseCommitMatched = true;
  let worktreeExists = true;
  let worktreeClean = true;

  if (execution.mode === "write") {
    const factsCwd = repositoryCwd ?? execution.worktree;
    let worktree = null;
    try {
      worktree = await facts.getWorktreeFact(execution.worktree, { cwd: factsCwd });
    } catch {
      worktree = null;
    }
    const branchMatched = worktree?.branch === execution.branch;
    worktreeExists = Boolean(worktree?.exists && branchMatched);
    worktreeClean = Boolean(worktree?.clean && branchMatched);

    let repository = null;
    if (worktree?.exists) {
      repository = await facts.getRepositoryFacts({ cwd: execution.worktree });
    }
    machineCommit = commit ?? repository?.head ?? null;
    const gitCwd = worktree?.exists ? execution.worktree : factsCwd;
    machineCommitExists = Boolean(machineCommit) && await facts.commitExists(machineCommit, { cwd: gitCwd });

    if (machineCommitExists) {
      const relationship = await facts.getBaseCommitRelationship(execution.baseCommit, machineCommit, { cwd: gitCwd });
      baseCommitMatched = Boolean(relationship.baseCommitExists && relationship.matched && relationship.mergeBase);
      if (relationship.baseCommitExists && worktree?.exists) {
        changedFiles = await facts.getChangedFiles({
          cwd: execution.worktree,
          baseCommit: execution.baseCommit,
          head: machineCommit,
          includeWorkingTree: true
        });
      }
    } else {
      baseCommitMatched = false;
    }
  } else {
    const repository = await facts.getRepositoryFacts({ cwd: repositoryCwd });
    machineCommit = repository.head;
    machineCommitExists = await facts.commitExists(machineCommit, { cwd: repository.root });
    const relationship = machineCommitExists
      ? await facts.getBaseCommitRelationship(execution.baseCommit, machineCommit, { cwd: repository.root })
      : { baseCommitExists: false, matched: false, mergeBase: null };
    baseCommitMatched = Boolean(
      relationship.baseCommitExists
      && relationship.matched
      && relationship.mergeBase === machineCommit
    );
    changedFiles = await facts.getChangedFiles({
      cwd: repository.root,
      baseCommit: relationship.baseCommitExists ? execution.baseCommit : repository.head,
      head: machineCommit,
      includeWorkingTree: true
    });
    changedFiles = changedFiles.filter((filePath) => !normalizedControllerOwnedPaths.has(normalizeRepositoryPath(filePath)));
    const workingTreeFiles = await facts.getChangedFiles({
      cwd: repository.root,
      baseCommit: machineCommit,
      head: machineCommit,
      includeWorkingTree: true
    });
    worktreeClean = workingTreeFiles.every((filePath) => normalizedControllerOwnedPaths.has(normalizeRepositoryPath(filePath)));
  }

  const boundaries = evaluateBoundaries({
    changedFiles,
    allowedPaths: workItem.allowedPaths,
    forbiddenPaths: workItem.forbiddenPaths
  });
  return {
    machineFacts: {
      commit: machineCommit,
      commitExists: machineCommitExists,
      actualChangedFiles: boundaries.actualChangedFiles,
      boundaryViolations: boundaries.boundaryViolations,
      forbiddenPathViolations: boundaries.forbiddenPathViolations,
      baseCommitMatched,
      worktreeExists,
      worktreeClean,
      tests: completedTests.map(evidenceTestRecord)
    },
    executorReport: normalizeExecutorReport(executorReport)
  };
}

function inspectResolvedEvidence({ execution, workItem, machineFacts, executorReport }, resolvedPolicy) {
  const { capabilities } = resolvedPolicy;
  const blockers = [];
  if (capabilities.commitExistenceRequired && !machineFacts.commitExists) blockers.push("invalid_commit");
  if (capabilities.baseCommitRelationshipRequired && !machineFacts.baseCommitMatched) {
    blockers.push("base_commit_mismatch");
  }
  if (capabilities.writeWorktreeRequired && execution.mode === "write" && !machineFacts.worktreeExists) {
    blockers.push("worktree_missing_or_branch_mismatch");
  }
  if (capabilities.cleanWriteWorktreeRequired && execution.mode === "write" && !machineFacts.worktreeClean) {
    blockers.push("dirty_or_mismatched_write_worktree");
  }
  if (capabilities.boundariesRequired && machineFacts.boundaryViolations.length > 0) {
    blockers.push("boundary_violation");
  }
  if (capabilities.forbiddenPathsRequired && machineFacts.forbiddenPathViolations.length > 0) {
    blockers.push("forbidden_path_violation");
  }
  if (capabilities.passingTestsRequired && machineFacts.tests.some((test) => test.exitCode !== 0)) {
    blockers.push("failed_test");
  }
  if (workItem && (capabilities.registeredTestEvidenceRequired || capabilities.allRequiredTestsRequired)) {
    const registeredCommands = workItem.requiredTests.map(parseRegisteredCommand);
    if (
      capabilities.registeredTestEvidenceRequired
      && machineFacts.tests.some(
        (test) => !registeredCommands.some((command) => commandsEqual(command, test.command)),
      )
    ) {
      blockers.push("unregistered_test_evidence");
    }
    if (
      capabilities.allRequiredTestsRequired
      && registeredCommands.some(
        (command) => !machineFacts.tests.some((test) => commandsEqual(command, test.command)),
      )
    ) {
      blockers.push("missing_required_test");
    }
  }
  if (
    capabilities.readOnlyChangesForbidden
    && execution.mode === "read-only"
    && machineFacts.actualChangedFiles.length > 0
  ) {
    blockers.push("readonly_changed_files");
  }
  if (
    capabilities.changedFileClaimsMustMatch
    && executorReport
    && !changedFileClaimsMatch(machineFacts.actualChangedFiles, executorReport.claimedChangedFiles)
  ) {
    blockers.push("changed_file_claim_mismatch");
  }
  return {
    acceptable: blockers.length === 0,
    verification: blockers.length === 0 ? ["machine_evidence_passed"] : blockers
  };
}

export function inspectEvidence(input, options = {}) {
  return inspectResolvedEvidence(input, resolveGovernancePolicy(options.policy));
}

export function createEvidenceCollector(options = {}) {
  return (input) => collectExecutionEvidence(input, options);
}

export function createEvidenceInspector(executorReport) {
  return (input, policy) => inspectResolvedEvidence({ ...input, executorReport }, policy);
}
