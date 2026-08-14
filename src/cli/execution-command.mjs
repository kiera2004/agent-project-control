import { getControlPaths, getControllerOwnedEvidencePaths } from "../storage/control-paths.mjs";
import { ExecutionRegistryStore } from "../storage/execution-registry-store.mjs";
import { WorkItemStore } from "../storage/work-item-store.mjs";
import {
  closeExecution,
  collectExecution,
  decideExecution,
  getExecution,
  inspectExecution,
  registerExecution,
  retryExecution,
  startExecution,
  testExecution,
} from "../core/executions.mjs";
import { createEvidenceCollector, createEvidenceInspector } from "../core/evidence.mjs";
import { readConfig } from "../core/config.mjs";
import { createExecutionPolicySnapshot } from "../core/policy-snapshot.mjs";
import { assertSchema } from "../schema/validator.mjs";
import { archiveExecutions } from "../storage/execution-archive.mjs";

const INJECTED_STORE_DEFAULT_CONFIG = Object.freeze({
  schemaVersion: "0.1",
  project: { name: "Injected Store" },
  controlDir: ".agent-control",
  controller: { branchPrefix: "codex/" },
  execution: { maxConcurrent: 1, writeIsolation: "branch_and_worktree" },
  networkAccess: false,
});

function option(args, name, required = false) {
  const index = args.indexOf(name);
  if (index !== -1 && args[index + 1]) return args[index + 1];
  if (required) throw new Error(`Missing required option ${name}`);
  return undefined;
}

function executorReport(args) {
  const report = {
    summary: "",
    claimedChangedFiles: [],
    risks: [],
    unresolvedIssues: [],
    rollback: "",
  };
  const fields = new Map([
    ["--summary", ["summary", false]],
    ["--claimed-changed-file", ["claimedChangedFiles", true]],
    ["--risk", ["risks", true]],
    ["--unresolved-issue", ["unresolvedIssues", true]],
    ["--rollback", ["rollback", false]],
  ]);
  const seen = new Set();
  for (let index = 0; index < args.length; index += 2) {
    const flag = args[index];
    const value = args[index + 1];
    const field = fields.get(flag);
    if (!field) throw new Error(`Unknown collect option: ${flag ?? "(missing)"}`);
    if (value == null || value.startsWith("--")) throw new Error(`Missing value for collect option ${flag}`);
    const [name, repeated] = field;
    if (!repeated && seen.has(flag)) throw new Error(`Collect option may only be used once: ${flag}`);
    if (repeated) report[name].push(value);
    else report[name] = value;
    seen.add(flag);
  }
  return report;
}

function requiredId(args) {
  if (!args[0] || args[0].startsWith("--")) throw new Error("Execution ID is required");
  return args[0];
}

function nowIso(now) {
  const value = typeof now === "function" ? now() : now ?? new Date();
  return (value instanceof Date ? value : new Date(value)).toISOString();
}

async function loadValidatedConfig(paths, options) {
  const supplied = options.config
    ?? (options.registryStore && options.workItemStore ? INJECTED_STORE_DEFAULT_CONFIG : null);
  if (!supplied) return readConfig(paths.repositoryRoot, paths.controlDir);
  await assertSchema("config", supplied);
  return { config: structuredClone(supplied) };
}

export async function runExecutionCommand(args, options = {}) {
  const io = options.io ?? console;
  const paths = options.paths ?? getControlPaths(options.repositoryRoot ?? process.cwd(), options.controlDir);
  const registryStore = options.registryStore ?? new ExecutionRegistryStore(paths);
  const workItemStore = options.workItemStore ?? new WorkItemStore(paths);
  const actor = options.actor ?? "controller";
  const [action, ...rest] = args;
  let result;

  switch (action) {
    case "archive": {
      const apply = rest.includes("--apply");
      if (apply && rest.includes("--dry-run")) throw new Error("Choose only one of --dry-run or --apply");
      const keepValue = option(rest, "--keep");
      const keep = keepValue === undefined ? 0 : Number.parseInt(keepValue, 10);
      if (!Number.isInteger(keep) || keep < 0) throw new Error("--keep must be a non-negative integer");
      result = await archiveExecutions(registryStore, paths, { actor, apply, keep });
      break;
    }
    case "register": {
      if (option(rest, "--mode", true) === "read-only" && !option(rest, "--base-commit")) {
        throw new Error("Read-only execution register requires --base-commit as the starting HEAD baseline");
      }
      const runtime = option(rest, "--runtime", true);
      const workItemId = option(rest, "--work-item", true);
      const [configured, workItemRecord] = await Promise.all([
        loadValidatedConfig(paths, options),
        workItemStore.read(workItemId),
      ]);
      const { config } = configured;
      const policySnapshot = createExecutionPolicySnapshot({
        config,
        workItem: workItemRecord.data,
        now: options.now,
      });
      result = await registerExecution(registryStore, workItemStore, {
        executionId: option(rest, "--execution-id"),
        workItemId,
        mode: option(rest, "--mode", true),
        runtime,
        agentId: option(rest, "--agent-id") ?? `${runtime}-unidentified`,
        branch: option(rest, "--branch"),
        worktree: option(rest, "--worktree"),
        baseCommit: option(rest, "--base-commit"),
      }, { actor, now: options.now, config, policySnapshot });
      break;
    }
    case "start":
      result = await startExecution(registryStore, requiredId(rest), { actor, now: options.now });
      break;
    case "collect": {
      const executionId = requiredId(rest);
      const report = executorReport(rest.slice(1));
      const beforeCollection = getExecution(await registryStore.read(), executionId);
      result = await collectExecution(registryStore, workItemStore, executionId, {
        actor,
        collector: options.collector ?? createEvidenceCollector({
          repositoryCwd: paths.repositoryRoot,
          executorReport: report,
          controllerOwnedPaths: getControllerOwnedEvidencePaths(paths, beforeCollection.workItemId),
        }),
        now: options.now,
      });
      break;
    }
    case "test": {
      const executionId = requiredId(rest);
      if (rest[1] !== "--" || rest.length < 3) {
        throw new Error("Execution test requires: execution test <ID> -- <command tokens>");
      }
      result = await testExecution(registryStore, workItemStore, executionId, rest.slice(2), {
        actor,
        repositoryRoot: paths.repositoryRoot,
        now: options.now,
        execFileImplementation: options.execFileImplementation,
      });
      break;
    }
    case "inspect": {
      const executionId = requiredId(rest);
      const beforeInspection = getExecution(await registryStore.read(), executionId);
      const inspection = await inspectExecution(registryStore, workItemStore, executionId, {
        actor,
        inspector: options.inspector ?? createEvidenceInspector(beforeInspection.evidence?.executorReport),
        now: options.now,
      });
      result = { execution: getExecution(await registryStore.read(), executionId), inspection };
      break;
    }
    case "decide": {
      const executionId = requiredId(rest);
      const beforeDecision = getExecution(await registryStore.read(), executionId);
      const flags = ["--accept", "--reject", "--retry"].filter((flag) => rest.includes(flag));
      if (flags.length !== 1) throw new Error("Choose exactly one of --accept, --reject, or --retry");
      const statuses = { "--accept": "accepted", "--reject": "rejected", "--retry": "retry_required" };
      const { config } = await loadValidatedConfig(paths, options);
      result = await decideExecution(registryStore, workItemStore, executionId, {
        status: statuses[flags[0]],
        actor,
        decidedAt: nowIso(options.now),
        notes: option(rest, "--notes") ?? "",
        verification: [],
      }, {
        actor,
        inspector: options.inspector ?? createEvidenceInspector(beforeDecision.evidence?.executorReport),
        currentConfig: config,
        now: options.now,
      });
      break;
    }
    case "close":
      result = await closeExecution(registryStore, requiredId(rest), { actor, now: options.now });
      break;
    case "retry": {
      const previousId = requiredId(rest);
      const previous = getExecution(await registryStore.read(), previousId);
      const [configured, workItemRecord] = await Promise.all([
        loadValidatedConfig(paths, options),
        workItemStore.read(previous.workItemId),
      ]);
      const { config } = configured;
      const policySnapshot = createExecutionPolicySnapshot({
        config,
        workItem: workItemRecord.data,
        now: options.now,
      });
      result = await retryExecution(registryStore, workItemStore, previousId, {
        executionId: option(rest, "--execution-id"),
        runtime: option(rest, "--runtime"),
        agentId: option(rest, "--agent-id"),
        branch: option(rest, "--branch"),
        worktree: option(rest, "--worktree"),
        baseCommit: option(rest, "--base-commit"),
      }, { actor, now: options.now, config, policySnapshot });
      break;
    }
    default:
      throw new Error(`Unknown execution action: ${action ?? "(missing)"}`);
  }

  if (!options.returnOnly) io.log(JSON.stringify(result, null, 2));
  return result;
}
