import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";

import { readConfig } from "../core/config.mjs";
import { getRepositoryFacts } from "../git/repository-facts.mjs";
import { validateExecution } from "../schema/validator.mjs";
import { ExecutionRegistryStore } from "../storage/execution-registry-store.mjs";
import { getControlPaths, repositoryRelativePath } from "../storage/control-paths.mjs";
import { WorkItemStore } from "../storage/work-item-store.mjs";
import { executionPolicySummary } from "../core/policy-snapshot.mjs";

const ACTIVE_EXECUTION_STATUSES = new Set(["registered", "running", "evidence_returned", "verification_pending", "verified"]);
const AGENTS_START = "<!-- agent-project-control:start -->";

function diagnostic(file, code, message) {
  return { file, code, message };
}

export async function doctorProject({ cwd = process.cwd(), controlDir = ".agent-control" } = {}) {
  const errors = [];
  const warnings = [];
  let repository;
  try {
    repository = await getRepositoryFacts({ cwd });
  } catch (error) {
    return { ok: false, repository: null, controlDir, errors: [diagnostic(".", "git_repository", error.message)], warnings: [] };
  }

  let configured;
  let paths = getControlPaths(repository.root, controlDir);
  try {
    configured = await readConfig(repository.root, controlDir);
    paths = configured.paths;
  } catch (error) {
    errors.push(diagnostic(repositoryRelativePath(repository.root, paths.config), "invalid_config", error.message));
  }

  let workItems = [];
  const workItemRecords = [];
  try {
    const store = new WorkItemStore(paths);
    const entries = await readdir(paths.workItems, { withFileTypes: true }).catch((error) => {
      if (error.code === "ENOENT") return [];
      throw error;
    });
    for (const entry of entries.filter((candidate) => candidate.isFile() && candidate.name.endsWith(".md") && candidate.name !== "TEMPLATE.md")) {
      const id = entry.name.slice(0, -3);
      try {
        const workItem = await store.read(id);
        workItems.push(workItem);
        workItemRecords.push({ fileName: entry.name, workItem });
        if (workItem.data.id !== id) {
          errors.push(diagnostic(`${paths.controlDir}/work-items/${entry.name}`, "filename_id_mismatch", `Filename ID ${id} does not match parsed ID ${workItem.data.id}`));
        }
      } catch (error) {
        errors.push(diagnostic(`${paths.controlDir}/work-items/${entry.name}`, "invalid_work_item", error.message));
      }
    }
  } catch (error) {
    errors.push(diagnostic(`${paths.controlDir}/work-items`, "invalid_work_item", error.message));
  }

  let registry;
  try {
    registry = await new ExecutionRegistryStore(paths).read();
  } catch (error) {
    errors.push(diagnostic(repositoryRelativePath(repository.root, paths.executionRegistry), "invalid_registry", error.message));
  }

  const itemsById = new Map();
  const filesById = new Map();
  for (const record of workItemRecords) {
    const { id } = record.workItem.data;
    const existingFile = filesById.get(id);
    if (existingFile) {
      errors.push(diagnostic(`${paths.controlDir}/work-items/${record.fileName}`, "duplicate_work_item_id", `Parsed ID ${id} is also declared by ${existingFile}`));
    } else {
      itemsById.set(id, record.workItem.data);
      filesById.set(id, record.fileName);
    }
  }
  for (const item of itemsById.values()) {
    for (const dependency of item.dependencies) {
      if (!itemsById.has(dependency)) {
        errors.push(diagnostic(`${paths.controlDir}/work-items/${item.id}.md`, "missing_dependency", `Dependency does not exist: ${dependency}`));
      }
    }
  }
  for (const cycle of findDependencyCycles(itemsById)) {
    const id = cycle[0];
    errors.push(diagnostic(`${paths.controlDir}/work-items/${filesById.get(id)}`, "dependency_cycle", `Dependency cycle detected: ${cycle.join(" -> ")}`));
  }

  if (registry) {
    const active = registry.executions.filter((execution) => ACTIVE_EXECUTION_STATUSES.has(execution.status));
    const maxConcurrent = configured?.config.execution.maxConcurrent ?? registry.maxConcurrentExecutions;
    if (active.length > maxConcurrent || active.length > registry.maxConcurrentExecutions) {
      errors.push(diagnostic(repositoryRelativePath(repository.root, paths.executionRegistry), "concurrency_limit", `Active executions ${active.length} exceed configured limit`));
    }
    for (const execution of registry.executions) {
      const result = await validateExecution(execution);
      if (!result.valid) {
        errors.push(diagnostic(repositoryRelativePath(repository.root, paths.executionRegistry), "invalid_execution", `${execution.executionId}: ${JSON.stringify(result.errors)}`));
      }
      if (!itemsById.has(execution.workItemId)) {
        errors.push(diagnostic(repositoryRelativePath(repository.root, paths.executionRegistry), "unknown_work_item", `${execution.executionId} references ${execution.workItemId}`));
      }
      if (execution.mode === "write" && (!execution.branch || !execution.worktree || !execution.baseCommit)) {
        errors.push(diagnostic(repositoryRelativePath(repository.root, paths.executionRegistry), "missing_write_isolation", `${execution.executionId} lacks branch, worktree, or baseCommit`));
      }
      if (execution.mode === "read-only") {
        const claimed = execution.evidence?.executorReport.claimedChangedFiles ?? [];
        if (claimed.length > 0) {
          errors.push(diagnostic(repositoryRelativePath(repository.root, paths.executionRegistry), "read_only_changes", `${execution.executionId} claims changed files`));
        }
      }
      try {
        const policy = executionPolicySummary(execution, configured?.config);
        if (ACTIVE_EXECUTION_STATUSES.has(execution.status) && policy.belowCurrentMinimum) {
          warnings.push(diagnostic(
            repositoryRelativePath(repository.root, paths.executionRegistry),
            "policy_minimum_drift",
            `${execution.executionId} snapshot ${policy.profile}@${policy.profileVersion} is below current minimum ${policy.currentMinimum}`,
          ));
        }
      } catch (error) {
        errors.push(diagnostic(
          repositoryRelativePath(repository.root, paths.executionRegistry),
          "invalid_policy_snapshot",
          `${execution.executionId}: ${error.message}`,
        ));
      }
    }
  }

  const agentsPath = path.join(repository.root, "AGENTS.md");
  const agentsInstalled = await readFile(agentsPath, "utf8")
    .then((source) => source.includes(AGENTS_START), (error) => {
      if (error.code === "ENOENT") return false;
      throw error;
    });
  if (!agentsInstalled) warnings.push(diagnostic("AGENTS.md", "agents_rules_missing", "Agent Project Control rules are not installed"));

  return {
    ok: errors.length === 0,
    repository,
    controlDir: paths.controlDir,
    summary: {
      workItems: workItems.length,
      executions: registry?.executions.length ?? 0,
      activeExecutions: registry?.executions.filter((execution) => ACTIVE_EXECUTION_STATUSES.has(execution.status)).length ?? 0,
      agentsRulesInstalled: agentsInstalled,
    },
    errors,
    warnings,
  };
}

function findDependencyCycles(itemsById) {
  const state = new Map();
  const stack = [];
  const cycles = [];
  const seen = new Set();

  function visit(id) {
    if (state.get(id) === "done") return;
    if (state.get(id) === "visiting") {
      const start = stack.indexOf(id);
      const cycle = [...stack.slice(start), id];
      const members = cycle.slice(0, -1);
      const canonical = [...members].sort().join("|");
      if (!seen.has(canonical)) {
        seen.add(canonical);
        cycles.push(cycle);
      }
      return;
    }
    state.set(id, "visiting");
    stack.push(id);
    for (const dependency of itemsById.get(id)?.dependencies ?? []) {
      if (itemsById.has(dependency)) visit(dependency);
    }
    stack.pop();
    state.set(id, "done");
  }

  for (const id of itemsById.keys()) visit(id);
  return cycles;
}

export async function runDoctorCommand(args, { cwd = process.cwd(), io = console } = {}) {
  try {
    const { values } = parseArgs({
      args,
      strict: true,
      allowPositionals: false,
      options: {
        json: { type: "boolean", default: false },
        "control-dir": { type: "string", default: ".agent-control" },
      },
    });
    const result = await doctorProject({ cwd, controlDir: values["control-dir"] });
    if (values.json) {
      io.log(JSON.stringify(result, null, 2));
    } else {
      io.log(result.ok ? "Doctor: healthy" : "Doctor: problems found");
      if (result.repository) io.log(`Git: ${result.repository.branch ?? "detached"} @ ${result.repository.head}${result.repository.dirty ? " (dirty)" : " (clean)"}`);
      for (const issue of [...result.errors, ...result.warnings]) io.log(`${issue.file}: [${issue.code}] ${issue.message}`);
    }
    return result.ok ? 0 : 1;
  } catch (error) {
    io.error(`doctor failed: ${error.message}`);
    return 1;
  }
}
