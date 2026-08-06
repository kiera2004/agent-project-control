import { access, appendFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";

import { getRepositoryFacts } from "../git/repository-facts.mjs";
import { getControlPaths, repositoryRelativePath } from "../storage/control-paths.mjs";

const templateRoot = new URL("../../templates/control-plane/", import.meta.url);
const agentsTemplate = new URL("../../templates/AGENTS.fragment.md", import.meta.url);
const templateFiles = Object.freeze([
  "config.yaml",
  "roadmap.yaml",
  "workstreams.yaml",
  "quality-gates.yaml",
  "execution-registry.json",
  "work-items/TEMPLATE.md",
  "reports/current-status.md",
]);
const AGENTS_START = "<!-- agent-project-control:start -->";

async function exists(filePath) {
  return access(filePath).then(() => true, (error) => {
    if (error.code === "ENOENT") return false;
    throw error;
  });
}

function renderTemplate(source, values) {
  return source
    .replaceAll("__PROJECT_NAME__", values.projectName)
    .replaceAll("__CONTROL_DIR__", values.controlDir);
}

export async function initProject({ cwd = process.cwd(), controlDir = ".agent-control", dryRun = false } = {}) {
  const repository = await getRepositoryFacts({ cwd }).catch((error) => {
    throw new Error(`Not a Git repository: ${cwd}`, { cause: error });
  });
  const paths = getControlPaths(repository.root, controlDir);
  const agentsPath = path.join(repository.root, "AGENTS.md");

  if (await exists(paths.controlRoot)) {
    return {
      ok: true,
      status: "already_initialized",
      repository,
      controlDir: paths.controlDir,
      created: [],
      agentsRules: "unchanged",
    };
  }

  const values = {
    projectName: path.basename(repository.root),
    controlDir: paths.controlDir,
  };
  const files = await Promise.all(templateFiles.map(async (relativePath) => ({
    relativePath,
    target: path.join(paths.controlRoot, ...relativePath.split("/")),
    content: renderTemplate(await readFile(new URL(relativePath, templateRoot), "utf8"), values),
  })));
  const fragment = renderTemplate(await readFile(agentsTemplate, "utf8"), values).trimEnd();
  const currentAgents = await readFile(agentsPath, "utf8").catch((error) => {
    if (error.code === "ENOENT") return null;
    throw error;
  });
  const agentsInstalled = currentAgents?.includes(AGENTS_START) ?? false;
  const created = files.map(({ target }) => repositoryRelativePath(repository.root, target));
  if (!agentsInstalled) created.push("AGENTS.md");

  if (dryRun) {
    return {
      ok: true,
      status: "dry_run",
      repository,
      controlDir: paths.controlDir,
      created,
      agentsRules: agentsInstalled ? "already_installed" : currentAgents === null ? "would_create" : "would_append",
    };
  }

  for (const file of files) {
    await mkdir(path.dirname(file.target), { recursive: true });
    await writeFile(file.target, file.content, { encoding: "utf8", flag: "wx" });
  }
  if (!agentsInstalled) {
    if (currentAgents === null) {
      await writeFile(agentsPath, `${fragment}\n`, { encoding: "utf8", flag: "wx" });
    } else {
      await appendFile(agentsPath, `${currentAgents.endsWith("\n") ? "\n" : "\n\n"}${fragment}\n`, "utf8");
    }
  }

  return {
    ok: true,
    status: "initialized",
    repository,
    controlDir: paths.controlDir,
    created,
    agentsRules: agentsInstalled ? "already_installed" : currentAgents === null ? "created" : "appended",
  };
}

export async function runInitCommand(args, { cwd = process.cwd(), io = console } = {}) {
  try {
    const { values } = parseArgs({
      args,
      strict: true,
      allowPositionals: false,
      options: {
        "control-dir": { type: "string", default: ".agent-control" },
        "dry-run": { type: "boolean", default: false },
      },
    });
    const result = await initProject({ cwd, controlDir: values["control-dir"], dryRun: values["dry-run"] });
    if (result.status === "already_initialized") {
      io.log(`Control plane already exists at ${result.controlDir}; no files changed.`);
    } else {
      io.log(`${result.status === "dry_run" ? "Would create" : "Created"} control plane at ${result.controlDir}:`);
      for (const file of result.created) io.log(`  ${file}`);
    }
    return 0;
  } catch (error) {
    io.error(`init failed: ${error.message}`);
    return 1;
  }
}

export { templateFiles };
