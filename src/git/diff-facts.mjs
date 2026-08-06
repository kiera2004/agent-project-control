import { createGitClient, normalizeGitPath } from "./git-client.mjs";

function parseNullDelimited(output) {
  return output
    .split("\0")
    .filter(Boolean)
    .map(normalizeGitPath);
}

function sortedUnique(paths) {
  return [...new Set(paths)].sort((left, right) => left.localeCompare(right));
}

export async function getUntrackedFiles({ cwd, gitClient = createGitClient({ cwd }) } = {}) {
  const result = await gitClient.run(["ls-files", "--others", "--exclude-standard", "-z"], { cwd });
  return sortedUnique(parseNullDelimited(result.stdout));
}

export async function getChangedFiles({
  cwd,
  baseCommit,
  head = "HEAD",
  includeWorkingTree = true,
  gitClient = createGitClient({ cwd })
} = {}) {
  if (!baseCommit) {
    throw new TypeError("baseCommit is required");
  }

  const commands = [["diff", "--name-only", "-z", baseCommit, head, "--"]];
  if (includeWorkingTree) {
    commands.push(
      ["diff", "--name-only", "-z", head, "--"],
      ["diff", "--cached", "--name-only", "-z", head, "--"],
      ["ls-files", "--others", "--exclude-standard", "-z"]
    );
  }

  const results = await Promise.all(commands.map((args) => gitClient.run(args, { cwd })));
  return sortedUnique(results.flatMap((result) => parseNullDelimited(result.stdout)));
}

export async function getDiffFacts(options = {}) {
  const [actualChangedFiles, untrackedFiles] = await Promise.all([
    getChangedFiles(options),
    getUntrackedFiles(options)
  ]);
  return { actualChangedFiles, untrackedFiles };
}

export { parseNullDelimited };
