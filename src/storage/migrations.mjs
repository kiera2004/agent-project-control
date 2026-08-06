export const CURRENT_SCHEMA_VERSION = "0.1";

export async function migrateDocument(document, options = {}) {
  const targetVersion = options.targetVersion ?? CURRENT_SCHEMA_VERSION;
  const migrations = options.migrations ?? {};
  let current = structuredClone(document);
  const visited = new Set();
  while (current.schemaVersion !== targetVersion) {
    if (typeof current.schemaVersion !== "string" || visited.has(current.schemaVersion)) {
      throw new Error(`Cannot migrate schema version: ${String(current.schemaVersion)}`);
    }
    visited.add(current.schemaVersion);
    const migrate = migrations[current.schemaVersion];
    if (!migrate) throw new Error(`No migration registered from schema version ${current.schemaVersion}`);
    current = await migrate(structuredClone(current));
  }
  return current;
}
