import { readFile } from "node:fs/promises";
import { atomicWriteJson } from "./atomic-write.mjs";
import { withFileLock } from "./file-lock.mjs";
import { migrateDocument } from "./migrations.mjs";
import { validateExecution } from "../schema/validator.mjs";

export async function assertExecutionRegistry(registry) {
  if (!registry || typeof registry !== "object" || Array.isArray(registry)) throw new Error("Registry must be an object");
  const keys = Object.keys(registry).sort();
  if (keys.join(",") !== "authority,executions,maxConcurrentExecutions,schemaVersion") {
    throw new Error("Registry contains missing or unknown fields");
  }
  if (registry.schemaVersion !== "0.1") throw new Error(`Unsupported Registry schemaVersion: ${String(registry.schemaVersion)}`);
  if (registry.authority !== "controller") throw new Error("Registry authority must be controller");
  if (!Number.isInteger(registry.maxConcurrentExecutions) || registry.maxConcurrentExecutions < 1) {
    throw new Error("Registry maxConcurrentExecutions must be an integer greater than zero");
  }
  if (!Array.isArray(registry.executions)) throw new Error("Registry executions must be an array");
  const ids = new Set();
  for (const execution of registry.executions) {
    const result = await validateExecution(execution);
    if (!result.valid) throw new Error(`Invalid Execution ${execution?.executionId ?? "unknown"}: ${JSON.stringify(result.errors)}`);
    if (ids.has(execution.executionId)) throw new Error(`Duplicate Execution ID: ${execution.executionId}`);
    ids.add(execution.executionId);
  }
  return registry;
}

export class ExecutionRegistryStore {
  constructor(paths, options = {}) {
    this.filePath = paths.executionRegistry;
    this.lockPath = `${this.filePath}.lock`;
    this.lockOptions = options.lockOptions;
    this.migrations = options.migrations ?? {};
    this.faultInjector = options.faultInjector;
  }

  async read() {
    const raw = JSON.parse(await readFile(this.filePath, "utf8"));
    const registry = await migrateDocument(raw, { migrations: this.migrations });
    return assertExecutionRegistry(registry);
  }

  async write(registry, options = {}) {
    if (options.actor !== "controller") throw new Error("Only the Controller may write the Execution Registry");
    return withFileLock(this.lockPath, async () => {
      await this.read();
      await atomicWriteJson(this.filePath, registry, {
        validate: assertExecutionRegistry,
        faultInjector: this.faultInjector,
      });
      return this.read();
    }, this.lockOptions);
  }

  async create(registry, options = {}) {
    if (options.actor !== "controller") throw new Error("Only the Controller may write the Execution Registry");
    return withFileLock(this.lockPath, async () => {
      await atomicWriteJson(this.filePath, registry, {
        overwrite: false,
        validate: assertExecutionRegistry,
        faultInjector: this.faultInjector,
      });
      return this.read();
    }, this.lockOptions);
  }

  async update(mutator, options = {}) {
    if (options.actor !== "controller") throw new Error("Only the Controller may write the Execution Registry");
    return withFileLock(this.lockPath, async () => {
      const current = await this.read();
      const updated = await mutator(structuredClone(current));
      await atomicWriteJson(this.filePath, updated, {
        validate: assertExecutionRegistry,
        faultInjector: this.faultInjector,
      });
      return this.read();
    }, this.lockOptions);
  }
}
