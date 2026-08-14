import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { atomicWriteJson } from "./atomic-write.mjs";
import { withFileLock } from "./file-lock.mjs";
import { assertExecutionRegistry } from "./execution-registry-store.mjs";

export const TERMINAL_EXECUTION_STATUSES = Object.freeze(["failed", "closed", "cancelled"]);

function indexDocument(index = {}) {
  const entries = Array.isArray(index.entries) ? index.entries : [];
  return { schemaVersion: "0.1", entries };
}

async function readIndex(filePath) {
  try {
    const parsed = JSON.parse(await readFile(filePath, "utf8"));
    if (!parsed || typeof parsed !== "object" || (parsed.schemaVersion && parsed.schemaVersion !== "0.1") || !Array.isArray(parsed.entries)) {
      throw new Error("Execution history index is invalid");
    }
    return indexDocument(parsed);
  } catch (error) {
    if (error.code === "ENOENT") return indexDocument();
    throw error;
  }
}

function archivePath(paths, execution) {
  const stamp = execution.finishedAt ?? execution.startedAt ?? new Date().toISOString();
  const month = stamp.slice(0, 7).replace(/[^0-9-]/g, "unknown");
  return path.join(paths.executionHistory, month, `${execution.executionId}.json`);
}

function candidates(registry, options = {}) {
  const terminal = new Set(options.statuses ?? TERMINAL_EXECUTION_STATUSES);
  const keep = Math.max(0, Number.isInteger(options.keep) ? options.keep : 0);
  const eligible = registry.executions.filter((execution) => terminal.has(execution.status));
  if (!keep) return eligible;
  const byWorkItem = new Map();
  for (const execution of eligible) {
    const list = byWorkItem.get(execution.workItemId) ?? [];
    list.push(execution);
    byWorkItem.set(execution.workItemId, list);
  }
  const retained = new Set();
  for (const list of byWorkItem.values()) {
    list.sort((a, b) => String(b.finishedAt ?? "").localeCompare(String(a.finishedAt ?? "")));
    list.slice(0, keep).forEach((execution) => retained.add(execution.executionId));
  }
  return eligible.filter((execution) => !retained.has(execution.executionId));
}

export async function readExecutionHistoryIndex(paths) {
  return readIndex(paths.executionHistoryIndex);
}

export async function archiveExecutions(registryStore, paths, options = {}) {
  const actor = options.actor ?? "controller";
  if (actor !== "controller") throw new Error("Only the Controller may archive Executions");
  const apply = options.apply === true;
  const lockOptions = options.lockOptions;
  return withFileLock(`${paths.executionRegistry}.archive.lock`, async () => {
    const registry = await registryStore.read();
    const index = await readIndex(paths.executionHistoryIndex);
    const existing = new Set(index.entries.map((entry) => entry.executionId));
    const selected = candidates(registry, options).filter((execution) => !existing.has(execution.executionId));
    const preview = selected.map((execution) => ({
      executionId: execution.executionId,
      workItemId: execution.workItemId,
      status: execution.status,
      archivePath: path.relative(paths.repositoryRoot, archivePath(paths, execution)).replaceAll("\\", "/"),
    }));
    if (!apply || selected.length === 0) return { applied: false, archived: [], retained: registry.executions.length - selected.length, candidates: preview };

    const newEntries = [];
    for (const execution of selected) {
      const target = archivePath(paths, execution);
      await mkdir(path.dirname(target), { recursive: true });
      const record = { schemaVersion: "0.1", archivedAt: new Date().toISOString(), execution };
      await atomicWriteJson(target, record, { overwrite: false, validate(value) {
        if (!value || value.schemaVersion !== "0.1" || !value.execution) throw new Error("Invalid archived Execution record");
      } });
      newEntries.push({ executionId: execution.executionId, workItemId: execution.workItemId, status: execution.status,
        closedAt: execution.finishedAt ?? null, commit: execution.evidence?.machineFacts?.commit ?? null,
        archivePath: path.relative(paths.repositoryRoot, target).replaceAll("\\", "/") });
    }
    const updated = { ...registry, executions: registry.executions.filter((execution) => !selected.includes(execution)) };
    await assertExecutionRegistry(updated);
    await atomicWriteJson(paths.executionHistoryIndex, { schemaVersion: "0.1", entries: [...index.entries, ...newEntries] }, { validate(value) {
      if (value.schemaVersion !== "0.1" || !Array.isArray(value.entries)) throw new Error("Invalid execution history index");
    } });
    await registryStore.write(updated, { actor });
    return { applied: true, archived: newEntries, retained: updated.executions.length, candidates: preview };
  }, lockOptions);
}
