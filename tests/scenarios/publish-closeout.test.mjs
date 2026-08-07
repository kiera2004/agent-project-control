import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { parse } from "yaml";

const repositoryRoot = path.resolve(import.meta.dirname, "../..");

async function text(relative) {
  return readFile(path.join(repositoryRoot, relative), "utf8");
}

test("package metadata identifies the public source and ships Chinese documentation", async () => {
  const packageJson = JSON.parse(await text("package.json"));
  assert.deepEqual(packageJson.repository, {
    type: "git",
    url: "git+https://github.com/kiera2004/agent-project-control.git",
  });
  assert.equal(packageJson.homepage, "https://github.com/kiera2004/agent-project-control#readme");
  assert.equal(packageJson.bugs.url, "https://github.com/kiera2004/agent-project-control/issues");
  assert.ok(packageJson.files.includes("docs/zh-CN/"));
});

test("CI covers the supported Node range on Linux macOS and Windows", async () => {
  const workflow = parse(await text(".github/workflows/ci.yml"));
  const job = workflow.jobs.test;
  assert.deepEqual(job.strategy.matrix.os, ["ubuntu-latest", "macos-latest", "windows-latest"]);
  assert.deepEqual(job.strategy.matrix.node, [20, 22, 24]);
  assert.equal(job.strategy["fail-fast"], false);
  assert.ok(job.steps.some((step) => step.uses === "actions/setup-python@v6"));
  assert.ok(job.steps.some((step) => step.run === "npm run check"));
  assert.ok(job.steps.some((step) => step.run === "npm pack --dry-run --ignore-scripts"));
});

test("release publishing uses OIDC without an embedded npm credential", async () => {
  const source = await text(".github/workflows/publish.yml");
  const workflow = parse(source);
  assert.deepEqual(workflow.on.release.types, ["published"]);
  assert.equal(workflow.permissions.contents, "read");
  assert.equal(workflow.permissions["id-token"], "write");
  assert.equal(workflow.jobs.publish["runs-on"], "ubuntu-latest");
  assert.match(source, /node-version: "24"/u);
  assert.match(source, /npm publish --access public/u);
  assert.match(source, /Release tag must equal/u);
  assert.doesNotMatch(source, /NODE_AUTH_TOKEN|NPM_TOKEN|secrets\./u);
});

test("English and Chinese READMEs document GitHub install and safe release bootstrap", async () => {
  const [english, chinese] = await Promise.all([text("README.md"), text("docs/zh-CN/README.md")]);
  for (const readme of [english, chinese]) {
    assert.match(readme, /github:kiera2004\/agent-project-control#v0\.1\.0/u);
    assert.match(readme, /npm login/u);
    assert.match(readme, /npm publish --access public/u);
    assert.match(readme, /publish\.yml/u);
    assert.match(readme, /id-token: write/u);
    assert.match(readme, /npm token|npm Token/u);
  }
});
