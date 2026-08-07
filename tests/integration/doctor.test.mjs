import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import { doctorProject, runDoctorCommand } from "../../src/cli/doctor-command.mjs";
import { initProject } from "../../src/cli/init-command.mjs";
import { makeRepository, status } from "./init-test-helper.mjs";
import { execution, minimalPolicySnapshot, validReadOnlyEvidence } from "./takeover-test-helper.mjs";

function workItemSource(id, dependencies = [], deliveryStatus = "ready") {
  return `---
schemaVersion: "0.1"
id: ${id}
title: ${id}
deliveryStatus: ${deliveryStatus}
assuranceLevel: unverified
workstreamId: general
locked: false
objective: Validate governance behavior
nonGoals: []
dependencies: ${JSON.stringify(dependencies)}
contextRefs: []
allowedPaths: []
forbiddenPaths: []
acceptanceCriteria: []
requiredTests: []
rollback:
  strategy: revert_commit
---
`;
}

async function controlHashes(repository) {
  const files = [
    "AGENTS.md",
    ".agent-control/config.yaml",
    ".agent-control/execution-registry.json",
    ".agent-control/work-items/TEMPLATE.md",
  ];
  return Object.fromEntries(await Promise.all(files.map(async (file) => {
    const content = await readFile(path.join(repository, ...file.split("/")));
    return [file, createHash("sha256").update(content).digest("hex")];
  })));
}

async function setStandardMinimum(repository) {
  const configPath = path.join(repository, ".agent-control", "config.yaml");
  const source = await readFile(configPath, "utf8");
  const withVersion = source.replace(/schemaVersion: ["']?0\.[12]["']?/u, 'schemaVersion: "0.2"');
  const updated = /governance:/u.test(withVersion)
    ? withVersion.replace(/governance:\r?\n\s+default:.*\r?\n\s+minimum:.*/u, "governance:\n  default: standard\n  minimum: standard")
    : `${withVersion.trimEnd()}\ngovernance:\n  default: standard\n  minimum: standard\n`;
  await writeFile(
    configPath,
    updated,
    "utf8",
  );
}

test("doctor validates an initialized repository without changing it", async () => {
  const repository = await makeRepository();
  await initProject({ cwd: repository });
  const before = await status(repository);
  const hashesBefore = await controlHashes(repository);

  const result = await doctorProject({ cwd: repository });

  assert.equal(result.ok, true);
  assert.equal(result.summary.agentsRulesInstalled, true);
  assert.equal(result.summary.executions, 0);
  assert.equal(await status(repository), before);
  assert.deepEqual(await controlHashes(repository), hashesBefore);
});

test("doctor identifies the exact invalid config file", async () => {
  const repository = await makeRepository();
  await initProject({ cwd: repository });
  const configPath = path.join(repository, ".agent-control", "config.yaml");
  await writeFile(configPath, "schemaVersion: wrong\n", "utf8");

  const result = await doctorProject({ cwd: repository });

  assert.equal(result.ok, false);
  assert.equal(result.errors[0].file, ".agent-control/config.yaml");
  assert.equal(result.errors[0].code, "invalid_config");
});

test("doctor identifies the exact invalid Work Item file", async () => {
  const repository = await makeRepository();
  await initProject({ cwd: repository });
  const itemPath = path.join(repository, ".agent-control", "work-items", "WI-BAD-001.md");
  await writeFile(itemPath, "---\nid: WI-BAD-001\n---\n", "utf8");

  const result = await doctorProject({ cwd: repository });

  assert.equal(result.ok, false);
  assert.ok(result.errors.some((error) => error.file === ".agent-control/work-items/WI-BAD-001.md"));
});

test("doctor reports missing AGENTS rules as a warning", async () => {
  const repository = await makeRepository();
  await initProject({ cwd: repository });
  await writeFile(path.join(repository, "AGENTS.md"), "user-only rules\n", "utf8");

  const result = await doctorProject({ cwd: repository });

  assert.equal(result.ok, true);
  assert.equal(result.summary.agentsRulesInstalled, false);
  assert.ok(result.warnings.some((warning) => warning.code === "agents_rules_missing"));
});

test("doctor JSON command output is structured and preserves the workspace", async () => {
  const repository = await makeRepository();
  await initProject({ cwd: repository });
  const before = await status(repository);
  const output = [];

  const exitCode = await runDoctorCommand(["--json"], { cwd: repository, io: { log: (line) => output.push(line), error() {} } });

  assert.equal(exitCode, 0);
  assert.equal(JSON.parse(output[0]).ok, true);
  assert.equal(await status(repository), before);
});

test("doctor flags excess active executions and unknown Work Items", async () => {
  const repository = await makeRepository();
  await initProject({ cwd: repository });
  const registryPath = path.join(repository, ".agent-control", "execution-registry.json");
  const registry = JSON.parse(await readFile(registryPath, "utf8"));
  registry.maxConcurrentExecutions = 1;
  registry.executions = ["1", "2"].map((suffix) => ({
    schemaVersion: "0.1",
    executionId: `EXE-TEST-${suffix}`,
    workItemId: "WI-MISSING-001",
    executorType: "coding_agent",
    runtime: "codex",
    agentId: `agent-${suffix}`,
    mode: "read-only",
    status: "registered",
    branch: null,
    worktree: null,
    baseCommit: "abcdef1",
    startedAt: null,
    finishedAt: null,
    transitions: [],
    evidence: null,
    controllerDecision: null,
  }));
  await writeFile(registryPath, `${JSON.stringify(registry, null, 2)}\n`, "utf8");

  const result = await doctorProject({ cwd: repository });

  assert.equal(result.ok, false);
  assert.ok(result.errors.some((error) => error.code === "concurrency_limit"));
  assert.equal(result.errors.filter((error) => error.code === "unknown_work_item").length, 2);
});

test("verified but unclosed executions count toward the concurrency limit", async () => {
  const repository = await makeRepository();
  await initProject({ cwd: repository });
  const registryPath = path.join(repository, ".agent-control", "execution-registry.json");
  const registry = JSON.parse(await readFile(registryPath, "utf8"));
  registry.maxConcurrentExecutions = 1;
  const transitions = [
    ["registered", "running"],
    ["running", "evidence_returned"],
    ["evidence_returned", "verification_pending"],
    ["verification_pending", "verified"],
  ].map(([from, to], index) => ({ from, to, at: `2026-08-06T00:00:0${index}Z`, actor: "controller" }));
  registry.executions = ["1", "2"].map((suffix) => ({
    schemaVersion: "0.1",
    executionId: `EXE-VERIFIED-${suffix}`,
    workItemId: "WI-MISSING-001",
    executorType: "coding_agent",
    runtime: "codex",
    agentId: `agent-${suffix}`,
    mode: "read-only",
    status: "verified",
    branch: null,
    worktree: null,
    baseCommit: "abcdef1",
    startedAt: "2026-08-06T00:00:00Z",
    finishedAt: null,
    transitions,
    evidence: null,
    controllerDecision: null,
  }));
  await writeFile(registryPath, `${JSON.stringify(registry, null, 2)}\n`, "utf8");

  const result = await doctorProject({ cwd: repository });

  assert.equal(result.summary.activeExecutions, 2);
  assert.ok(result.errors.some((error) => error.code === "concurrency_limit"));
});

test("doctor detects filename mismatch, duplicate parsed IDs, and dependency cycles", async () => {
  const repository = await makeRepository();
  await initProject({ cwd: repository });
  const directory = path.join(repository, ".agent-control", "work-items");
  await writeFile(path.join(directory, "WI-FILE-001.md"), workItemSource("WI-ACTUAL-001"), "utf8");
  await writeFile(path.join(directory, "WI-ACTUAL-001.md"), workItemSource("WI-ACTUAL-001"), "utf8");
  await writeFile(path.join(directory, "WI-CYCLE-A.md"), workItemSource("WI-CYCLE-A", ["WI-CYCLE-B"]), "utf8");
  await writeFile(path.join(directory, "WI-CYCLE-B.md"), workItemSource("WI-CYCLE-B", ["WI-CYCLE-A"]), "utf8");

  const before = await status(repository);
  const result = await doctorProject({ cwd: repository });

  assert.equal(result.ok, false);
  assert.ok(result.errors.some((error) => error.code === "filename_id_mismatch" && error.file.endsWith("WI-FILE-001.md")));
  assert.ok(result.errors.some((error) => error.code === "duplicate_work_item_id"));
  assert.ok(result.errors.some((error) => error.code === "dependency_cycle" && /WI-CYCLE-A.*WI-CYCLE-B.*WI-CYCLE-A/u.test(error.message)));
  assert.equal(await status(repository), before);
});

test("doctor preserves read-only historical machine changes for a closed retry", async () => {
  const repository = await makeRepository();
  await initProject({ cwd: repository });
  const workItemId = "WI-HISTORY-001";
  await writeFile(
    path.join(repository, ".agent-control", "work-items", `${workItemId}.md`),
    workItemSource(workItemId, [], "closed"),
    "utf8",
  );
  const registryPath = path.join(repository, ".agent-control", "execution-registry.json");
  const registry = JSON.parse(await readFile(registryPath, "utf8"));
  registry.executions = [execution({
    id: "EXE-HISTORY-001",
    workItemId,
    status: "closed",
    evidence: validReadOnlyEvidence({ actualChangedFiles: ["src/historical-change.mjs"] }),
    decision: {
      status: "retry_required",
      actor: "controller",
      decidedAt: "2026-08-06T00:00:05Z",
      notes: "historical machine evidence",
      verification: ["read_only_changed_files"],
    },
  })];
  await writeFile(registryPath, `${JSON.stringify(registry, null, 2)}\n`, "utf8");
  const before = await readFile(registryPath, "utf8");

  const result = await doctorProject({ cwd: repository });

  assert.equal(result.ok, true);
  assert.equal(result.errors.some((error) => error.code === "read_only_changes"), false);
  assert.equal(await readFile(registryPath, "utf8"), before);
  assert.match(before, /src\/historical-change\.mjs/u);
});

test("doctor rejects a read-only executor claim even for closed retry history", async () => {
  const repository = await makeRepository();
  await initProject({ cwd: repository });
  const workItemId = "WI-HISTORY-CLAIM-001";
  await writeFile(
    path.join(repository, ".agent-control", "work-items", `${workItemId}.md`),
    workItemSource(workItemId, [], "closed"),
    "utf8",
  );
  const evidence = validReadOnlyEvidence({ actualChangedFiles: ["src/machine-fact.mjs"] });
  evidence.executorReport.claimedChangedFiles = ["src/agent-claim.mjs"];
  const registryPath = path.join(repository, ".agent-control", "execution-registry.json");
  const registry = JSON.parse(await readFile(registryPath, "utf8"));
  registry.executions = [execution({
    id: "EXE-HISTORY-CLAIM-001",
    workItemId,
    status: "closed",
    evidence,
    decision: {
      status: "retry_required",
      actor: "controller",
      decidedAt: "2026-08-06T00:00:05Z",
      notes: "invalid agent claim",
      verification: ["executor_claimed_read_only_changes"],
    },
  })];
  await writeFile(registryPath, `${JSON.stringify(registry, null, 2)}\n`, "utf8");

  const result = await doctorProject({ cwd: repository });

  assert.equal(result.ok, false);
  const claimError = result.errors.find((error) => (
    (error.code === "read_only_changes" && /EXE-HISTORY-CLAIM-001 claims changed files/u.test(error.message))
    || (error.code === "invalid_registry" && /claimedChangedFiles/u.test(error.message))
  ));
  assert.ok(claimError, "the Registry schema or doctor policy must reject a read-only executor claim");
});

test("doctor reports active policy snapshots below a raised minimum without rewriting them", async () => {
  const repository = await makeRepository();
  await initProject({ cwd: repository });
  await setStandardMinimum(repository);
  const workItemId = "WI-DRIFT-001";
  await writeFile(
    path.join(repository, ".agent-control", "work-items", `${workItemId}.md`),
    workItemSource(workItemId, [], "in_progress"),
    "utf8",
  );
  const registryPath = path.join(repository, ".agent-control", "execution-registry.json");
  const registry = JSON.parse(await readFile(registryPath, "utf8"));
  registry.executions = [execution({
    id: "EXE-DRIFT-001",
    workItemId,
    status: "running",
    policySnapshot: minimalPolicySnapshot(),
  })];
  await writeFile(registryPath, `${JSON.stringify(registry, null, 2)}\n`, "utf8");
  const before = await readFile(registryPath, "utf8");

  const result = await doctorProject({ cwd: repository });

  assert.equal(result.ok, true);
  assert.ok(result.warnings.some((warning) => warning.code === "policy_minimum_drift"));
  assert.equal(await readFile(registryPath, "utf8"), before);
});
