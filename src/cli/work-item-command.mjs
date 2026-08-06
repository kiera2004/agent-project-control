import { readFile } from "node:fs/promises";
import YAML from "yaml";
import { getControlPaths, resolveRepositoryPath } from "../storage/control-paths.mjs";
import { ExecutionRegistryStore } from "../storage/execution-registry-store.mjs";
import { WorkItemStore } from "../storage/work-item-store.mjs";
import {
  createWorkItem,
  getReadyWorkItems,
  updateWorkItemStatus,
  validateStoredWorkItem,
} from "../core/work-items.mjs";

function parseDraft(source) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)([\s\S]*)$/.exec(source);
  if (match) return { data: YAML.parse(match[1]), body: match[2] };
  return { data: YAML.parse(source), body: "" };
}

function optionValue(args, name) {
  const index = args.indexOf(name);
  if (index === -1 || !args[index + 1]) throw new Error(`Missing required option ${name}`);
  return args[index + 1];
}

function statusOptions(args) {
  const updates = {};
  for (let index = 0; index < args.length; index += 1) {
    const option = args[index];
    if (!["--delivery-status", "--assurance-level"].includes(option)) {
      throw new Error(`Unknown set-status option: ${option}`);
    }
    if (!args[index + 1] || args[index + 1].startsWith("--")) {
      throw new Error(`Missing required option ${option}`);
    }
    const field = option === "--delivery-status" ? "deliveryStatus" : "assuranceLevel";
    if (updates[field] !== undefined) throw new Error(`Duplicate option ${option}`);
    updates[field] = args[index + 1];
    index += 1;
  }
  if (Object.keys(updates).length === 0) {
    throw new Error("set-status requires --delivery-status and/or --assurance-level");
  }
  return updates;
}

function printable(record) {
  return record?.data ?? record;
}

export async function runWorkItemCommand(args, options = {}) {
  const io = options.io ?? console;
  const paths = options.paths ?? getControlPaths(options.repositoryRoot ?? process.cwd(), options.controlDir);
  const store = options.workItemStore ?? new WorkItemStore(paths);
  const registryStore = options.executionRegistryStore ?? new ExecutionRegistryStore(paths);
  const [action, ...rest] = args;
  let result;

  switch (action) {
    case "create": {
      const draftPath = optionValue(rest, "--from");
      if (draftPath.includes("\\")) throw new Error(`Draft path must use forward slashes: ${draftPath}`);
      const resolvedDraftPath = resolveRepositoryPath(paths.repositoryRoot, draftPath);
      const draft = parseDraft(await readFile(resolvedDraftPath, "utf8"));
      result = await createWorkItem(store, draft.data, draft.body);
      break;
    }
    case "validate":
      if (!rest[0]) throw new Error("Work Item ID is required");
      result = await validateStoredWorkItem(store, rest[0]);
      break;
    case "show":
      if (!rest[0]) throw new Error("Work Item ID is required");
      result = await store.read(rest[0]);
      break;
    case "list":
      result = await store.list();
      break;
    case "ready": {
      const [items, registry] = await Promise.all([store.list(), registryStore.read()]);
      result = getReadyWorkItems(items, registry);
      break;
    }
    case "set-status": {
      const [id, ...statusArgs] = rest;
      if (!id) throw new Error("Work Item ID is required");
      result = await updateWorkItemStatus(store, id, statusOptions(statusArgs));
      break;
    }
    default:
      throw new Error(`Unknown work-item action: ${action ?? "(missing)"}`);
  }

  const output = Array.isArray(result) ? result.map(printable) : printable(result);
  if (!options.returnOnly) io.log(JSON.stringify(output, null, 2));
  return output;
}

export { parseDraft as parseWorkItemDraft };
