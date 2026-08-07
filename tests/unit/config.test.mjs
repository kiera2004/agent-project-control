import assert from "node:assert/strict";
import test from "node:test";

import { parseConfig } from "../../src/core/config.mjs";

const base = `
project:
  name: Policy fixture
controlDir: .agent-control
controller:
  branchPrefix: codex/
execution:
  maxConcurrent: 1
  writeIsolation: branch_and_worktree
networkAccess: false
`;

test("parseConfig accepts unchanged 0.1 and governance-aware 0.2", async () => {
  const legacy = await parseConfig(`schemaVersion: "0.1"\n${base}`);
  assert.equal(legacy.schemaVersion, "0.1");
  assert.equal(legacy.governance, undefined);

  const current = await parseConfig(`schemaVersion: "0.2"\n${base}governance:\n  default: standard\n  minimum: minimal\n`);
  assert.deepEqual(current.governance, { default: "standard", minimum: "minimal" });
});

test("parseConfig rejects governance on 0.1 and unsupported profiles on 0.2", async () => {
  await assert.rejects(
    parseConfig(`schemaVersion: "0.1"\n${base}governance:\n  default: standard\n  minimum: minimal\n`),
    /config validation failed/iu,
  );
  await assert.rejects(
    parseConfig(`schemaVersion: "0.2"\n${base}governance:\n  default: enterprise\n  minimum: minimal\n`),
    /config validation failed/iu,
  );
});
