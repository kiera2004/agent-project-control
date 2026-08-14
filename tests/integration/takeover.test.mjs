import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import { formatTakeoverText, runTakeoverCommand, takeoverProject } from "../../src/cli/takeover-command.mjs";
import { execution, makeTakeoverRepository, minimalPolicySnapshot, validReadOnlyEvidence, workItemSource } from "./takeover-test-helper.mjs";

async function installFixture(repository, controlDir, items, executions) {
  const controlRoot = path.join(repository, ...controlDir.split("/"));
  const workItems = path.join(controlRoot, "work-items");
  await mkdir(workItems, { recursive: true });
  for (const item of items) await writeFile(path.join(workItems, `${item.id}.md`), workItemSource(item), "utf8");
  const registryPath = path.join(controlRoot, "execution-registry.json");
  const registry = JSON.parse(await readFile(registryPath, "utf8"));
  registry.executions = executions;
  await writeFile(registryPath, `${JSON.stringify(registry, null, 2)}\n`, "utf8");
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

test("takeover reports Git and empty control-plane state without reading source", async () => {
  const repository = await makeTakeoverRepository();
  await mkdir(path.join(repository, "src"));
  await writeFile(path.join(repository, "src", "do-not-read.bin"), Buffer.from([0xff, 0xfe, 0x00]));

  const brief = await takeoverProject({ cwd: repository });

  assert.equal(brief.project.name, path.basename(repository));
  assert.equal(brief.git.dirty, true);
  assert.deepEqual(brief.workItems.active, []);
  assert.deepEqual(brief.contextRefs, []);
  assert.match(brief.recommendedNextSteps[0], /Create a Work Item/u);
});

test("takeover classifies active, ready, blocked, and verified-unclosed work", async () => {
  const repository = await makeTakeoverRepository();
  const evidence = validReadOnlyEvidence();
  const decision = { status: "accepted", actor: "controller", decidedAt: "2026-08-06T00:00:05Z", notes: "ok", verification: [] };
  await installFixture(repository, ".agent-control", [
    { id: "WI-DONE-001", status: "integrated" },
    { id: "WI-ACTIVE-001", status: "in_progress", contextRefs: ["src/active.mjs"] },
    { id: "WI-READY-001", dependencies: ["WI-DONE-001"], contextRefs: ["tests/ready.test.mjs"] },
    { id: "WI-BLOCKED-001", dependencies: ["WI-ACTIVE-001"] },
  ], [execution({ id: "EXE-ACTIVE-001", workItemId: "WI-ACTIVE-001", status: "verified", evidence, decision })]);

  const brief = await takeoverProject({ cwd: repository });

  assert.deepEqual(brief.workItems.active.map((item) => item.id), ["WI-ACTIVE-001", "WI-DONE-001"]);
  assert.deepEqual(brief.workItems.readyToStart.map((item) => item.id), ["WI-READY-001"]);
  assert.deepEqual(brief.workItems.blocked.map((item) => item.id), ["WI-BLOCKED-001"]);
  assert.equal(brief.executions.active[0].status, "verified");
  assert.equal(brief.executions.incompleteAcceptance.length, 0);
  assert.deepEqual(brief.contextRefs, ["src/active.mjs"]);
});

test("takeover blocks conflicting ready work while recommending nonconflicting parallel work", async () => {
  const repository = await makeTakeoverRepository();
  await installFixture(repository, ".agent-control", [
    { id: "WI-WRITER-001", status: "in_progress", allowedPaths: ["src/shared/**"] },
    { id: "WI-CONFLICT-001", status: "ready", allowedPaths: ["src/shared/feature/**"] },
    { id: "WI-PARALLEL-001", status: "ready", allowedPaths: ["src/independent/**"], contextRefs: ["src/independent/entry.mjs"] },
  ], [execution({ id: "EXE-WRITER-001", workItemId: "WI-WRITER-001", status: "registered", mode: "write" })]);

  const brief = await takeoverProject({ cwd: repository });

  assert.deepEqual(brief.workItems.readyToStart.map((item) => item.id), ["WI-PARALLEL-001"]);
  const conflict = brief.workItems.blocked.find((item) => item.id === "WI-CONFLICT-001");
  assert.ok(conflict);
  assert.deepEqual(conflict.reasons, ["write_path_conflict:EXE-WRITER-001"]);
  assert.ok(brief.recommendedNextSteps.some((step) => /WI-PARALLEL-001.*parallel/u.test(step)));
});

test("failed, retry, rejected, and invalid evidence are never presented as accepted", async () => {
  const repository = await makeTakeoverRepository();
  const badEvidence = validReadOnlyEvidence({ tests: [{ command: ["npm", "test"], exitCode: 1, startedAt: "2026-08-06T00:00:00Z", finishedAt: "2026-08-06T00:00:01Z" }] });
  const retry = { status: "retry_required", actor: "controller", decidedAt: "2026-08-06T00:00:05Z", notes: "retry", verification: [] };
  const rejected = { status: "rejected", actor: "controller", decidedAt: "2026-08-06T00:00:05Z", notes: "reject", verification: [] };
  await installFixture(repository, ".agent-control", [
    { id: "WI-RETRY-001", status: "ready", contextRefs: ["src/retry.mjs"] },
    { id: "WI-BAD-EVIDENCE-001", status: "in_progress", contextRefs: ["src/evidence.mjs"] },
    { id: "WI-FAILED-001", status: "in_progress" },
    { id: "WI-REJECTED-001", status: "ready" },
  ], [
    execution({ id: "EXE-RETRY-001", workItemId: "WI-RETRY-001", status: "failed", evidence: validReadOnlyEvidence(), decision: retry }),
    execution({ id: "EXE-BAD-EVIDENCE-001", workItemId: "WI-BAD-EVIDENCE-001", status: "evidence_returned", evidence: badEvidence }),
    execution({ id: "EXE-FAILED-001", workItemId: "WI-FAILED-001", status: "failed", evidence: validReadOnlyEvidence() }),
    execution({ id: "EXE-REJECTED-001", workItemId: "WI-REJECTED-001", status: "closed", evidence: validReadOnlyEvidence(), decision: rejected }),
  ]);

  const brief = await takeoverProject({ cwd: repository });
  const text = formatTakeoverText(brief);

  assert.ok(brief.executions.incompleteAcceptance.some((item) => item.acceptanceState === "retry_required"));
  assert.ok(brief.executions.incompleteAcceptance.some((item) => item.acceptanceState === "evidence_invalid"));
  assert.ok(brief.executions.incompleteAcceptance.some((item) => item.acceptanceState === "failed"));
  assert.ok(brief.executions.incompleteAcceptance.some((item) => item.acceptanceState === "rejected"));
  assert.ok(brief.workItems.blocked.some((item) => item.id === "WI-RETRY-001"));
  assert.doesNotMatch(text, /EXE-(?:RETRY|BAD-EVIDENCE|FAILED|REJECTED)-001[^\n]*accepted/u);
  assert.deepEqual(brief.contextRefs, ["src/evidence.mjs"]);
});

test("text and JSON command output work with a custom control directory", async () => {
  const controlDir = "governance/control";
  const repository = await makeTakeoverRepository(controlDir);
  const jsonOutput = [];
  const textOutput = [];

  assert.equal(await runTakeoverCommand(["--json", "--control-dir", controlDir], { cwd: repository, io: { log: (value) => jsonOutput.push(value), error() {} } }), 0);
  assert.equal(JSON.parse(jsonOutput[0]).project.controlDir, controlDir);
  assert.equal(await runTakeoverCommand(["--control-dir", controlDir], { cwd: repository, io: { log: (value) => textOutput.push(value), error() {} } }), 0);
  assert.match(textOutput[0], /Project:/u);
  assert.match(textOutput[0], /Recommended contextRefs:/u);
});

test("takeover is read-only", async () => {
  const repository = await makeTakeoverRepository();
  const registryPath = path.join(repository, ".agent-control", "execution-registry.json");
  const beforeRegistry = await readFile(registryPath);
  const beforeAgents = await readFile(path.join(repository, "AGENTS.md"));

  await takeoverProject({ cwd: repository });

  assert.deepEqual(await readFile(registryPath), beforeRegistry);
  assert.deepEqual(await readFile(path.join(repository, "AGENTS.md")), beforeAgents);
});

test("takeover ignores a superseded retry after a later accepted execution", async () => {
  const repository = await makeTakeoverRepository();
  const evidence = validReadOnlyEvidence();
  await installFixture(repository, ".agent-control", [
    { id: "WI-RETRY-001", status: "integrated", contextRefs: ["src/retry.mjs"] },
  ], [
    execution({
      id: "EXE-RETRY-OLD", workItemId: "WI-RETRY-001", status: "closed", evidence,
      decision: { status: "retry_required", actor: "controller", decidedAt: "2026-08-06T00:00:05Z", notes: "retry", verification: [] },
    }),
    execution({
      id: "EXE-RETRY-NEW", workItemId: "WI-RETRY-001", status: "closed", evidence,
      decision: { status: "accepted", actor: "controller", decidedAt: "2026-08-06T00:01:05Z", notes: "accepted", verification: [] },
    }),
  ]);

  const brief = await takeoverProject({ cwd: repository });
  assert.deepEqual(brief.executions.incompleteAcceptance, []);
  assert.doesNotMatch(brief.recommendedNextSteps.join("\n"), /EXE-RETRY-OLD|retry_required/u);
});

test("takeover inspects evidence with the captured resolved policy snapshot", async () => {
  const repository = await makeTakeoverRepository();
  await installFixture(repository, ".agent-control", [
    { id: "WI-POLICY-001", status: "integrated", contextRefs: ["src/policy.mjs"] },
  ], [execution({
    id: "EXE-POLICY-001",
    workItemId: "WI-POLICY-001",
    status: "closed",
    evidence: validReadOnlyEvidence(),
    decision: { status: "accepted", actor: "controller", decidedAt: "2026-08-06T00:01:05Z", notes: "accepted", verification: [] },
    policySnapshot: minimalPolicySnapshot(),
  })]);

  const brief = await takeoverProject({ cwd: repository });
  assert.equal(brief.executions.incompleteAcceptance.length, 0);
});

test("takeover keeps terminal Work Item failures historical without recommending retry", async () => {
  const repository = await makeTakeoverRepository();
  const evidence = validReadOnlyEvidence();
  const retry = {
    status: "retry_required",
    actor: "controller",
    decidedAt: "2026-08-06T00:00:05Z",
    notes: "historical retry",
    verification: [],
  };
  const rejected = {
    status: "rejected",
    actor: "controller",
    decidedAt: "2026-08-06T00:01:05Z",
    notes: "historical rejection",
    verification: [],
  };
  await installFixture(repository, ".agent-control", [
    { id: "WI-CLOSED-001", status: "closed" },
    { id: "WI-CANCELLED-001", status: "cancelled" },
  ], [
    execution({
      id: "EXE-CLOSED-RETRY",
      workItemId: "WI-CLOSED-001",
      status: "closed",
      evidence,
      decision: retry,
    }),
    execution({
      id: "EXE-CANCELLED-REJECTED",
      workItemId: "WI-CANCELLED-001",
      status: "closed",
      evidence,
      decision: rejected,
    }),
  ]);
  const registryPath = path.join(repository, ".agent-control", "execution-registry.json");
  const before = await readFile(registryPath, "utf8");

  const brief = await takeoverProject({ cwd: repository });

  assert.deepEqual(brief.executions.incompleteAcceptance, []);
  assert.doesNotMatch(
    brief.recommendedNextSteps.join("\n"),
    /EXE-CLOSED-RETRY|EXE-CANCELLED-REJECTED|register a new Execution for retry/u,
  );
  assert.match(before, /EXE-CLOSED-RETRY/u);
  assert.match(before, /EXE-CANCELLED-REJECTED/u);
  assert.equal(await readFile(registryPath, "utf8"), before, "takeover must preserve historical evidence");
});

test("takeover exposes active policy drift and recommends a compliant retry", async () => {
  const repository = await makeTakeoverRepository();
  await setStandardMinimum(repository);
  await installFixture(repository, ".agent-control", [
    { id: "WI-DRIFT-001", status: "in_progress", contextRefs: ["src/drift.mjs"] },
  ], [execution({
    id: "EXE-DRIFT-001",
    workItemId: "WI-DRIFT-001",
    status: "running",
    policySnapshot: minimalPolicySnapshot(),
  })]);

  const brief = await takeoverProject({ cwd: repository });
  const active = brief.executions.active.find(({ executionId }) => executionId === "EXE-DRIFT-001");
  assert.equal(active.policy.profile, "minimal");
  assert.equal(active.policy.currentMinimum, "standard");
  assert.equal(active.policy.belowCurrentMinimum, true);
  assert.equal(active.acceptanceState, "policy_drift");
  assert.ok(brief.workItems.blocked.some(({ reasons }) => reasons.includes("execution_policy_drift:EXE-DRIFT-001")));
  assert.match(brief.recommendedNextSteps.join("\n"), /policy_drift.*new Execution/u);
  assert.deepEqual(brief.contextRefs, ["src/drift.mjs"]);
});
