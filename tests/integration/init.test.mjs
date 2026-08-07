import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import { initProject, runInitCommand } from "../../src/cli/init-command.mjs";
import { makeRepository, status } from "./init-test-helper.mjs";

test("init installs a canonical control plane in a new Git repository", async () => {
  const repository = await makeRepository();
  const result = await initProject({ cwd: repository });

  assert.equal(result.status, "initialized");
  const config = await readFile(path.join(repository, ".agent-control", "config.yaml"), "utf8");
  assert.match(config, /schemaVersion: "0\.2"/u);
  assert.match(config, /controlDir: "\.agent-control"/u);
  assert.match(config, /governance:\s*\r?\n\s+default: standard\s*\r?\n\s+minimum: minimal/u);
  const workItemTemplate = await readFile(path.join(repository, ".agent-control", "work-items", "TEMPLATE.md"), "utf8");
  assert.match(workItemTemplate, /schemaVersion: "0\.2"/u);
  assert.match(workItemTemplate, /governanceProfile: standard/u);
  assert.match(await readFile(path.join(repository, "AGENTS.md"), "utf8"), /agent-project-control:start/);
  assert.deepEqual(JSON.parse(await readFile(path.join(repository, ".agent-control", "execution-registry.json"), "utf8")).executions, []);
});

test("dry-run reports files without writing", async () => {
  const repository = await makeRepository();
  const before = await status(repository);
  const result = await initProject({ cwd: repository, controlDir: "governance/control", dryRun: true });

  assert.equal(result.status, "dry_run");
  assert.equal(await status(repository), before);
  await assert.rejects(readFile(path.join(repository, "governance", "control", "config.yaml")), { code: "ENOENT" });
});

test("existing control plane and AGENTS file remain byte-for-byte unchanged", async () => {
  const repository = await makeRepository();
  const controlRoot = path.join(repository, ".agent-control");
  await mkdir(controlRoot);
  await writeFile(path.join(controlRoot, "user-file.txt"), "do not replace\n", "utf8");
  await writeFile(path.join(repository, "AGENTS.md"), "user rules\n", "utf8");

  const result = await initProject({ cwd: repository });

  assert.equal(result.status, "already_initialized");
  assert.equal(await readFile(path.join(controlRoot, "user-file.txt"), "utf8"), "do not replace\n");
  assert.equal(await readFile(path.join(repository, "AGENTS.md"), "utf8"), "user rules\n");
});

test("init preserves an already dirty workspace and appends existing AGENTS rules", async () => {
  const repository = await makeRepository();
  await writeFile(path.join(repository, "README.md"), "dirty fixture\n", "utf8");
  await writeFile(path.join(repository, "AGENTS.md"), "user rules\n", "utf8");

  await initProject({ cwd: repository });

  assert.match(await readFile(path.join(repository, "README.md"), "utf8"), /dirty fixture/);
  const agents = await readFile(path.join(repository, "AGENTS.md"), "utf8");
  assert.match(agents, /^user rules/m);
  assert.match(agents, /agent-project-control:start/);
});

test("init rejects a non-Git directory and unsafe control path", async () => {
  const repository = await makeRepository();
  await assert.rejects(initProject({ cwd: path.dirname(repository) }), /not a git repository/i);
  await assert.rejects(initProject({ cwd: repository, controlDir: "../escape" }), /unsafe segment|escapes repository/i);
});

test("runInitCommand converts usage failures into an exit code", async () => {
  const errors = [];
  assert.equal(await runInitCommand(["--unknown"], { io: { log() {}, error: (message) => errors.push(message) } }), 1);
  assert.match(errors.join("\n"), /Unknown option/);
});
