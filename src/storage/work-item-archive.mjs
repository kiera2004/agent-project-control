import { copyFile, mkdir, readFile, readdir, unlink } from "node:fs/promises";
import path from "node:path";
import YAML from "yaml";
import { atomicWriteJson } from "./atomic-write.mjs";
import { withFileLock } from "./file-lock.mjs";

const ARCHIVABLE_STATUS = "closed";

function parse(source, filePath) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)([\s\S]*)$/.exec(source);
  if (!match) throw new Error(`Work Item is missing YAML frontmatter: ${filePath}`);
  return { data: YAML.parse(match[1]), body: match[2] };
}

function archivePath(paths, id) {
  return path.join(paths.workItemHistory, `${id}.md`);
}

async function readIndex(paths) {
  try {
    return JSON.parse(await readFile(paths.workItemHistoryIndex, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return { schemaVersion: "0.1", entries: [] };
    throw error;
  }
}

export async function readWorkItemHistoryIndex(paths) {
  return readIndex(paths);
}

export async function listArchivedWorkItems(paths) {
  const index = await readIndex(paths);
  return index.entries ?? [];
}

export async function readArchivedWorkItem(paths, id) {
  if (!/^[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)+$/.test(id)) throw new Error(`Invalid Work Item ID: ${id}`);
  const index = await readIndex(paths);
  const entry = index.entries.find((candidate) => candidate.workItemId === id);
  if (!entry) throw new Error(`Archived Work Item not found: ${id}`);
  return parse(await readFile(path.join(paths.repositoryRoot, entry.archivePath), "utf8"), entry.archivePath);
}

export async function archiveWorkItems(store, paths, options = {}) {
  const actor = options.actor ?? "controller";
  if (actor !== "controller") throw new Error("Only the Controller may archive Work Items");
  const apply = options.apply === true;
  const requested = options.ids?.length ? new Set(options.ids) : null;
  const records = await store.list();
  const candidates = records.filter(({ data }) => data.deliveryStatus === ARCHIVABLE_STATUS && (!requested || requested.has(data.id)));
  const index = await readIndex(paths);
  const known = new Set(index.entries.map((entry) => entry.workItemId));
  const preview = candidates.map(({ data }) => ({ workItemId: data.id, title: data.title, status: data.deliveryStatus }));
  if (!apply || candidates.length === 0) return { applied: false, candidates: preview, archived: [], retained: records.length };

  return withFileLock(`${paths.workItems}.archive.lock`, async () => {
    await mkdir(paths.workItemHistory, { recursive: true });
    const added = [];
    const backups = [];
    try {
      for (const record of candidates) {
        const target = archivePath(paths, record.data.id);
        if (known.has(record.data.id)) throw new Error(`Work Item already archived: ${record.data.id}`);
        try { await readFile(target, "utf8"); throw new Error(`Refusing to overwrite archive: ${target}`); } catch (error) { if (error.code !== "ENOENT") throw error; }
        const source = store.filePath(record.data.id);
        const backup = `${source}.bak`;
        await copyFile(source, backup);
        backups.push({ source, backup });
        await copyFile(source, target);
        added.push({ workItemId: record.data.id, archivedAt: new Date().toISOString(), archivePath: path.relative(paths.repositoryRoot, target).replaceAll("\\", "/") });
      }
      const updated = { schemaVersion: "0.1", entries: [...index.entries, ...added] };
      await atomicWriteJson(paths.workItemHistoryIndex, updated, { overwrite: true, validate(value) { if (value.schemaVersion !== "0.1" || !Array.isArray(value.entries)) throw new Error("Invalid Work Item history index"); } });
      for (const { source } of backups) await unlink(source);
      return { applied: true, candidates: preview, archived: added, retained: records.length - added.length };
    } catch (error) {
      for (const { source, backup } of backups) { await copyFile(backup, source).catch(() => undefined); }
      throw error;
    }
  });
}
