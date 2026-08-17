import { mkdir, readFile, readdir } from "node:fs/promises";
import path from "node:path";
import YAML from "yaml";
import { assertSchema } from "../schema/validator.mjs";
import { atomicWriteFile } from "./atomic-write.mjs";
import { migrateDocument } from "./migrations.mjs";

export const WORK_ITEM_SCHEMA_VERSION = "0.2";

const DEFAULT_WORK_ITEM_MIGRATIONS = Object.freeze({
  "0.1": (document) => ({ ...document, schemaVersion: WORK_ITEM_SCHEMA_VERSION }),
});

function splitWorkItem(source, filePath) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)([\s\S]*)$/.exec(source);
  if (!match) throw new Error(`Work Item is missing YAML frontmatter: ${filePath}`);
  return { data: YAML.parse(match[1]), body: match[2] };
}

function serializeWorkItem(data, body = "") {
  const normalizedBody = body.replace(/^\s+|\s+$/g, "");
  return `---\n${YAML.stringify(data).trimEnd()}\n---\n${normalizedBody ? `\n${normalizedBody}\n` : ""}`;
}

export class WorkItemStore {
  constructor(paths, options = {}) {
    this.directory = paths.workItems;
    this.migrations = { ...DEFAULT_WORK_ITEM_MIGRATIONS, ...(options.migrations ?? {}) };
  }

  filePath(id) {
    if (!/^[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)+$/.test(id)) throw new Error(`Invalid Work Item ID: ${id}`);
    return path.join(this.directory, `${id}.md`);
  }

  async read(id) {
    const filePath = this.filePath(id);
    const parsed = splitWorkItem(await readFile(filePath, "utf8"), filePath);
    parsed.data = await migrateDocument(parsed.data, {
      targetVersion: WORK_ITEM_SCHEMA_VERSION,
      migrations: this.migrations,
    });
    await assertSchema("workItem", parsed.data);
    return parsed;
  }

  async list() {
    let entries;
    try {
      entries = await readdir(this.directory, { withFileTypes: true });
    } catch (error) {
      if (error.code === "ENOENT") return [];
      throw error;
    }
    const ids = entries
      .filter((entry) => entry.isFile() && entry.name.endsWith(".md") && entry.name !== "TEMPLATE.md")
      .map((entry) => entry.name.slice(0, -3))
      .sort();
    return Promise.all(ids.map((id) => this.read(id)));
  }

  async create(data, body = "") {
    await assertSchema("workItem", data);
    await mkdir(this.directory, { recursive: true });
    const content = serializeWorkItem(data, body);
    await atomicWriteFile(this.filePath(data.id), content, {
      overwrite: false,
      async validate(serialized) {
        const parsed = splitWorkItem(serialized, data.id);
        await assertSchema("workItem", parsed.data);
      },
    });
    return this.read(data.id);
  }

  async update(data, body = "") {
    await assertSchema("workItem", data);
    const target = this.filePath(data.id);
    await this.read(data.id);
    await atomicWriteFile(target, serializeWorkItem(data, body), {
      async validate(serialized) {
        const parsed = splitWorkItem(serialized, target);
        await assertSchema("workItem", parsed.data);
      },
    });
    return this.read(data.id);
  }
}
