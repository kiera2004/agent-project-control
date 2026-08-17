import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

const execFileAsync = promisify(execFile);
const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const npmCli = process.env.npm_execpath;

async function run(command, args, cwd, options = {}) {
  return execFileAsync(command, args, {
    cwd,
    encoding: "utf8",
    maxBuffer: 20 * 1024 * 1024,
    shell: false,
    windowsHide: true,
    ...options,
  });
}

async function npm(args, cwd, options = {}) {
  assert.ok(npmCli, "npm_execpath is required; run this suite through npm test");
  return run(process.execPath, [npmCli, ...args], cwd, options);
}

test("release metadata and README describe the evidence-aligned product", async () => {
  const packageJson = JSON.parse(await readFile(path.join(repositoryRoot, "package.json"), "utf8"));
  const readme = await readFile(path.join(repositoryRoot, "README.md"), "utf8");

  assert.equal(packageJson.version, "0.2.2");
  assert.equal(packageJson.engines.node, ">=20");
  assert.equal(packageJson.type, "module");
  assert.deepEqual(Object.keys(packageJson.dependencies).sort(), ["ajv", "yaml"]);
  assert.deepEqual(packageJson.files, [
    "bin/",
    "src/",
    "schemas/",
    "templates/",
    "skill/",
    "examples/node-project/package.json",
    "examples/node-project/src/",
    "examples/node-project/test/",
    "examples/python-project/**/*.py",
    "docs/zh-CN/",
    "README.md",
    "LICENSE",
  ]);

  for (const phrase of [
    "repository-local governance layer",
    "not a coding-agent runtime",
    "agent-control doctor",
    "agent-control takeover",
    "execution collect",
    "execution test",
    "execution inspect",
    "execution decide",
    "work-item set-status",
    "execution retry",
    "Windows with Node.js 24.18.0 and Python 3.12.10",
    "did not execute the suite on macOS or Linux",
    "one host only",
    "does not create or launch an LLM/coding agent",
  ]) {
    assert.match(readme, new RegExp(phrase.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&"), "u"));
  }

  const acceptedLifecycle = [
    'execution decide EXE-001 --accept --notes "Machine evidence and registered tests pass"',
    "work-item set-status WI-AUTH-001 --delivery-status implemented --assurance-level integration_tested",
    "work-item set-status WI-AUTH-001 --delivery-status integrated",
    "execution close EXE-001",
    "work-item set-status WI-AUTH-001 --delivery-status closed",
  ];
  let previous = -1;
  for (const command of acceptedLifecycle) {
    const position = readme.indexOf(command);
    assert.ok(position > previous, `${command} must appear in legal lifecycle order`);
    previous = position;
  }
  assert.doesNotMatch(
    readme,
    /set-status WI-AUTH-001 --delivery-status closed --assurance-level/u,
    "the example must not jump directly from in_progress to closed",
  );

  assert.match(
    readme,
    /execution retry EXE-001 --branch codex\/wi-auth-001-retry-1 --worktree C:\/worktrees\/wi-auth-001-retry-1 --base-commit <fresh-base-commit>/u,
  );
  assert.match(readme, /execution start <new-execution-id>/u);
  assert.match(readme, /fresh branch, a dedicated worktree, and the current intended base commit/u);

  for (const claim of [
    "Standard is the compatibility default",
    "Minimal saves time for one Agent and one writer",
    "A successful Minimal flow creates no Execution",
    "assurance remains `unverified`",
    "immutable policy snapshot",
    "`enterprise` is unsupported",
    "not production, commercial, real-user, macOS, Linux, or Enterprise validation",
  ]) {
    assert.match(readme, new RegExp(claim.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&"), "u"));
  }
});

test("package metadata and CLI report the exact 0.2.2 release version", async () => {
  const [packageJson, packageLock] = await Promise.all(
    ["package.json", "package-lock.json"].map(async (file) =>
      JSON.parse(await readFile(path.join(repositoryRoot, file), "utf8")),
    ),
  );
  assert.equal(packageJson.version, "0.2.2");
  assert.equal(packageLock.version, "0.2.2");
  assert.equal(packageLock.packages[""].version, "0.2.2");

  const result = await run(
    process.execPath,
    [path.join(repositoryRoot, "bin", "agent-control.mjs"), "--version"],
    repositoryRoot,
  );
  assert.equal(result.stdout.trim(), "0.2.2");
});

test("documented Python example command runs from its stated directory", async () => {
  const readme = await readFile(path.join(repositoryRoot, "README.md"), "utf8");
  assert.match(
    readme,
    /cd examples\/python-project\r?\npython -m unittest discover -s tests\r?\ncd \.\.\/\.\./u,
  );
  const result = await run(
    "python",
    ["-m", "unittest", "discover", "-s", "tests"],
    path.join(repositoryRoot, "examples", "python-project"),
  );
  assert.match(`${result.stdout}\n${result.stderr}`, /OK/u);
});

test("npm package contains only the public runtime and documentation allowlist", async () => {
  const { stdout } = await npm(["pack", "--dry-run", "--json", "--ignore-scripts"], repositoryRoot);
  const [manifest] = JSON.parse(stdout);
  assert.equal(manifest.filename, "agent-project-control-0.2.2.tgz");
  assert.equal(manifest.version, "0.2.2");
  const files = manifest.files.map((entry) => entry.path.replaceAll("\\", "/"));
  const allowedRoots = ["bin/", "src/", "schemas/", "templates/", "skill/", "examples/", "docs/zh-CN/"];

  assert.ok(files.includes("package.json"));
  assert.ok(files.includes("README.md"));
  assert.ok(files.includes("LICENSE"));
  assert.ok(files.includes("bin/agent-control.mjs"));
  assert.ok(files.includes("docs/zh-CN/README.md"));
  for (const file of files) {
    assert.ok(
      ["package.json", "README.md", "LICENSE"].includes(file) ||
        allowedRoots.some((root) => file.startsWith(root)),
      `unexpected package file: ${file}`,
    );
    assert.ok(
      ![".agent-control/", "tests/", "fixtures/", "worktrees/", "node_modules/"].some((root) =>
        file.startsWith(root),
      ),
      `private repository content was packed: ${file}`,
    );
    assert.doesNotMatch(file, /(?:^|\/)(?:\.env(?:\.|$)|.*\.(?:bak|lock|tgz))$/u);
    assert.doesNotMatch(file, /(?:^|\/)(__pycache__|.*\.pyc)(?:\/|$)/u);
  }
});

test("packed artifact installs offline and initializes a temporary Git repository", async (t) => {
  const temporaryRoot = await mkdtemp(path.join(tmpdir(), "apc-release-"));
  t.after(() => rm(temporaryRoot, { recursive: true, force: true }));

  const packRoot = path.join(temporaryRoot, "pack");
  const installRoot = path.join(temporaryRoot, "install");
  const targetRepository = path.join(temporaryRoot, "target");
  await Promise.all([mkdir(packRoot), mkdir(installRoot), mkdir(targetRepository)]);

  const { stdout } = await npm(
    ["pack", "--json", "--ignore-scripts", "--pack-destination", packRoot],
    repositoryRoot,
  );
  const [packed] = JSON.parse(stdout);
  const tarball = path.join(packRoot, packed.filename);
  await writeFile(path.join(installRoot, "package.json"), '{"private":true}\n', "utf8");

  try {
    await npm(
      [
        "install",
        "--offline",
        "--ignore-scripts",
        "--no-audit",
        "--no-fund",
        "--prefix",
        installRoot,
        tarball,
      ],
      installRoot,
    );
  } catch (error) {
    if (/ENOTCACHED|cache mode is 'only-if-cached'/u.test(`${error.stderr ?? ""}`)) {
      t.skip("offline npm dependency cache is unavailable");
      return;
    }
    throw error;
  }

  const installedCli = path.join(
    installRoot,
    "node_modules",
    "agent-project-control",
    "bin",
    "agent-control.mjs",
  );
  const help = await run(process.execPath, [installedCli, "--help"], installRoot);
  assert.match(help.stdout, /Agent Project Control/u);

  await run("git", ["init", "-q"], targetRepository);
  await run("git", ["config", "user.name", "APC Release Test"], targetRepository);
  await run("git", ["config", "user.email", "apc-release@example.invalid"], targetRepository);
  await writeFile(path.join(targetRepository, "README.md"), "# Package installation fixture\n", "utf8");
  await run("git", ["add", "README.md"], targetRepository);
  await run("git", ["commit", "-qm", "initial fixture"], targetRepository);
  await run(process.execPath, [installedCli, "init"], targetRepository);
  const config = await readFile(path.join(targetRepository, ".agent-control", "config.yaml"), "utf8");
  assert.match(config, /schemaVersion:\s*["']?0\.2/u);
});
