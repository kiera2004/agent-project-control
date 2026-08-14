import { readConfig } from "./config.mjs";
import { getRepositoryFacts } from "../git/repository-facts.mjs";
import { getControlPaths } from "../storage/control-paths.mjs";
import { ExecutionRegistryStore } from "../storage/execution-registry-store.mjs";
import { WorkItemStore } from "../storage/work-item-store.mjs";

export const GLOBAL_REVIEW_RECOMMENDATIONS = Object.freeze([
  "continue",
  "integrate",
  "reprioritize",
  "freeze_local_fix",
  "request_user_decision",
]);

const TERMINAL_EXECUTIONS = new Set(["closed", "failed", "cancelled"]);
const COMPLETED_ITEMS = new Set(["integrated", "closed"]);

function signal(code, triggered, details) {
  return { code, triggered, details };
}

function recommendationFor({ signals, metrics }) {
  if (metrics.userDecisionRequired) return "request_user_decision";
  if (signals.find((item) => item.code === "retry_hotspot" && item.triggered)
    || signals.find((item) => item.code === "path_churn" && item.triggered)) {
    return "freeze_local_fix";
  }
  if (signals.find((item) => item.code === "stale_integration" && item.triggered)) {
    return "integrate";
  }
  if (signals.find((item) => item.code === "completed_batch" && item.triggered)) {
    return "reprioritize";
  }
  if (signals.find((item) => item.code === "dirty_control_plane" && item.triggered)) {
    return "integrate";
  }
  return "continue";
}

export async function reviewProject({ cwd = process.cwd(), controlDir = ".agent-control" } = {}) {
  const repository = await getRepositoryFacts({ cwd });
  const { config, paths } = await readConfig(repository.root, controlDir);
  const [items, registry] = await Promise.all([
    new WorkItemStore(paths).list(),
    new ExecutionRegistryStore(paths).read(),
  ]);
  const workItems = items.map(({ data }) => data);
  const executions = registry.executions;
  const completedWorkItems = workItems.filter((item) => COMPLETED_ITEMS.has(item.deliveryStatus));
  const activeWorkItems = workItems.filter((item) => !COMPLETED_ITEMS.has(item.deliveryStatus) && item.deliveryStatus !== "cancelled");
  const retriesByWorkItem = new Map();
  const pathCounts = new Map();
  for (const execution of executions) {
    if (["retry_required", "rejected", "failed"].includes(execution.controllerDecision?.status ?? execution.status)) {
      retriesByWorkItem.set(execution.workItemId, (retriesByWorkItem.get(execution.workItemId) ?? 0) + 1);
    }
    for (const changedPath of execution.evidence?.machineFacts?.actualChangedFiles ?? []) {
      const area = String(changedPath).split("/")[0] || ".";
      pathCounts.set(area, (pathCounts.get(area) ?? 0) + 1);
    }
  }
  const retryHotspots = [...retriesByWorkItem.entries()].filter(([, count]) => count >= 3);
  const pathHotspots = [...pathCounts.entries()].filter(([, count]) => count >= 4);
  const staleItems = workItems.filter((item) => item.deliveryStatus === "implemented");
  const terminalExecutions = executions.filter((execution) => TERMINAL_EXECUTIONS.has(execution.status));
  const metrics = {
    workItems: { total: workItems.length, active: activeWorkItems.length, completed: completedWorkItems.length },
    executions: { total: executions.length, active: executions.length - terminalExecutions.length, terminal: terminalExecutions.length },
    retryHotspots: retryHotspots.map(([workItemId, count]) => ({ workItemId, count })),
    pathHotspots: pathHotspots.map(([area, count]) => ({ area, count })),
    staleImplementedWorkItems: staleItems.map((item) => item.id),
    userDecisionRequired: false,
  };
  const signals = [
    signal("completed_batch", completedWorkItems.length >= 3, `completedWorkItems=${completedWorkItems.length}; threshold=3`),
    signal("retry_hotspot", retryHotspots.length > 0, retryHotspots.length ? `${retryHotspots.length} Work Item(s) reached three failed/retry outcomes` : "none"),
    signal("path_churn", pathHotspots.length > 0, pathHotspots.length ? `${pathHotspots.length} path area(s) have four or more changed-file observations` : "none"),
    signal("stale_integration", staleItems.length > 0, staleItems.length ? `${staleItems.length} Work Item(s) remain implemented` : "none"),
    signal("dirty_control_plane", repository.dirty, repository.dirty ? "repository has uncommitted changes" : "clean"),
  ];
  const due = signals.some((item) => item.triggered);
  const review = { project: { name: config.project.name, controlDir: paths.controlDir }, git: { branch: repository.branch, head: repository.head, dirty: repository.dirty }, due, recommendation: recommendationFor({ signals, metrics }), signals, metrics };
  return review;
}

