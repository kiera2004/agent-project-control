import { resolve } from "node:path";

import { createGitClient, normalizeGitPath } from "./git-client.mjs";

function cleanOutput(output) {
  return output.trim();
}

export async function getRepositoryRoot({ cwd, gitClient = createGitClient({ cwd }) } = {}) {
  const result = await gitClient.run(["rev-parse", "--show-toplevel"], { cwd });
  return normalizeGitPath(resolve(cleanOutput(result.stdout)));
}

export async function getCurrentBranch({ cwd, gitClient = createGitClient({ cwd }) } = {}) {
  const result = await gitClient.run(["symbolic-ref", "--quiet", "--short", "HEAD"], {
    cwd,
    allowExitCodes: [1]
  });
  return result.exitCode === 0 ? cleanOutput(result.stdout) : null;
}

export async function getHeadCommit({ cwd, gitClient = createGitClient({ cwd }) } = {}) {
  const result = await gitClient.run(["rev-parse", "--verify", "HEAD"], { cwd });
  return cleanOutput(result.stdout);
}

export async function commitExists(commit, { cwd, gitClient = createGitClient({ cwd }) } = {}) {
  const result = await gitClient.run(["cat-file", "-e", `${commit}^{commit}`], {
    cwd,
    allowExitCodes: [1, 128]
  });
  return result.exitCode === 0;
}

export async function getMergeBase(left, right, { cwd, gitClient = createGitClient({ cwd }) } = {}) {
  const result = await gitClient.run(["merge-base", left, right], { cwd, allowExitCodes: [1] });
  return result.exitCode === 0 ? cleanOutput(result.stdout) : null;
}

export async function isAncestor(ancestor, descendant, { cwd, gitClient = createGitClient({ cwd }) } = {}) {
  const result = await gitClient.run(["merge-base", "--is-ancestor", ancestor, descendant], {
    cwd,
    allowExitCodes: [1]
  });
  return result.exitCode === 0;
}

export async function getCommitFacts(commit, options = {}) {
  const exists = await commitExists(commit, options);
  return { commit, exists };
}

export async function getBaseCommitRelationship(baseCommit, head = "HEAD", options = {}) {
  if (!(await commitExists(baseCommit, options)) || !(await commitExists(head, options))) {
    return { baseCommit, head, baseCommitExists: await commitExists(baseCommit, options), matched: false, mergeBase: null };
  }

  const [mergeBase, matched] = await Promise.all([
    getMergeBase(baseCommit, head, options),
    isAncestor(baseCommit, head, options)
  ]);
  return { baseCommit, head, baseCommitExists: true, matched, mergeBase };
}

export async function getRepositoryFacts({ cwd, gitClient = createGitClient({ cwd }) } = {}) {
  const root = await getRepositoryRoot({ cwd, gitClient });
  const [branch, head, status] = await Promise.all([
    getCurrentBranch({ cwd: root, gitClient }),
    getHeadCommit({ cwd: root, gitClient }),
    gitClient.run(["status", "--porcelain=v1", "-z", "--untracked-files=all"], { cwd: root })
  ]);

  return {
    root,
    branch,
    head,
    detached: branch === null,
    clean: status.stdout.length === 0,
    dirty: status.stdout.length > 0
  };
}
