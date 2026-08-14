import path from "node:path";
import { existsSync, realpathSync } from "node:fs";

function isOutside(root, candidate) {
  const relative = path.relative(root, candidate);
  return relative === ".." || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative);
}

export function toInternalPath(value) {
  return value.replaceAll("\\", "/");
}

export function resolveRepositoryPath(repositoryRoot, repositoryPath) {
  if (typeof repositoryPath !== "string" || repositoryPath.length === 0) {
    throw new TypeError("Repository path must be a non-empty string");
  }
  const internal = toInternalPath(repositoryPath);
  if (path.posix.isAbsolute(internal) || path.win32.isAbsolute(internal)) {
    throw new Error(`Absolute repository path is not allowed: ${repositoryPath}`);
  }
  const segments = internal.split("/");
  if (segments.some((segment) => segment === "" || segment === "." || segment === "..")) {
    throw new Error(`Repository path contains an unsafe segment: ${repositoryPath}`);
  }
  const root = path.resolve(repositoryRoot);
  const resolved = path.resolve(root, ...segments);
  if (isOutside(root, resolved)) {
    throw new Error(`Repository path escapes repository: ${repositoryPath}`);
  }
  const realRoot = realpathSync(root);
  let existingAncestor = resolved;
  while (!existsSync(existingAncestor)) existingAncestor = path.dirname(existingAncestor);
  if (isOutside(realRoot, realpathSync(existingAncestor))) {
    throw new Error(`Repository path escapes repository through a symbolic link: ${repositoryPath}`);
  }
  return resolved;
}

export function repositoryRelativePath(repositoryRoot, absolutePath) {
  const root = path.resolve(repositoryRoot);
  const resolved = path.resolve(absolutePath);
  const relative = path.relative(root, resolved);
  if (isOutside(root, resolved)) {
    throw new Error(`Path is outside repository: ${absolutePath}`);
  }
  return toInternalPath(relative);
}

export function getControlPaths(repositoryRoot, controlDir = ".agent-control") {
  const root = path.resolve(repositoryRoot);
  const controlRoot = resolveRepositoryPath(root, controlDir);
  return Object.freeze({
    repositoryRoot: root,
    controlDir: toInternalPath(controlDir),
    controlRoot,
    config: path.join(controlRoot, "config.yaml"),
    roadmap: path.join(controlRoot, "roadmap.yaml"),
    workstreams: path.join(controlRoot, "workstreams.yaml"),
    qualityGates: path.join(controlRoot, "quality-gates.yaml"),
    executionRegistry: path.join(controlRoot, "execution-registry.json"),
    executionHistory: path.join(controlRoot, "history", "executions"),
    executionHistoryIndex: path.join(controlRoot, "history", "execution-index.json"),
    workItems: path.join(controlRoot, "work-items"),
    workItemHistory: path.join(controlRoot, "history", "work-items"),
    workItemHistoryIndex: path.join(controlRoot, "history", "work-item-index.json"),
    reports: path.join(controlRoot, "reports"),
  });
}

export function getControllerOwnedEvidencePaths(paths, workItemId) {
  if (!/^[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)+$/.test(workItemId)) {
    throw new Error(`Invalid Work Item ID: ${workItemId}`);
  }
  const workItem = resolveRepositoryPath(
    paths.repositoryRoot,
    `${paths.controlDir}/work-items/${workItemId}.md`,
  );
  return [paths.executionRegistry, workItem]
    .flatMap((filePath) => [filePath, `${filePath}.bak`, `${filePath}.lock`])
    .map((filePath) => repositoryRelativePath(paths.repositoryRoot, filePath));
}
