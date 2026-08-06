import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import { doctorProject, runDoctorCommand } from "../../src/cli/doctor-command.mjs";
import { initProject } from "../../src/cli/init-command.mjs";
import { makeRepository, status } from "./init-test-helper.mjs";

test("doctor validates an initialized repository without changing it", async () => {
  const repository = await makeRepository();
  await initProject({ cwd: repository });
  const before = await status(repository);

  const result = await doctorProject({ cwd: repository });

  assert.equal(result.ok, true);
  assert.equal(result.summary.agentsRulesInstalled, true);
  assert.equal(result.summary.executions, 0);
  assert.equal(await status(repository), before);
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
    baseCommit: null,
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
