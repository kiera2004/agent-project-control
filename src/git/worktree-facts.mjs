import { realpath, stat } from "node:fs/promises";
import { basename, dirname, resolve } from "node:path";

import { createGitClient, normalizeGitPath } from "./git-client.mjs";

function parseWorktreePorcelain(output) {
  const tokens = output.includes("\0") ? output.split("\0") : output.split(/\r?\n/u);
  const records = [];
  let current = null;

  for (const rawToken of tokens) {
    const token = rawToken.trim();
    if (!token) {
      continue;
    }
    const separator = token.indexOf(" ");
    const key = separator === -1 ? token : token.slice(0, separator);
    const value = separator === -1 ? true : token.slice(separator + 1);

    if (key === "worktree") {
      if (current) {
        records.push(current);
      }
      current = { path: normalizeGitPath(value), head: null, branch: null, detached: false, bare: false, locked: false };
    } else if (current && key === "HEAD") {
      current.head = value;
    } else if (current && key === "branch") {
      current.branch = value.replace(/^refs\/heads\//u, "");
    } else if (current && key === "detached") {
      current.detached = true;
    } else if (current && key === "bare") {
      current.bare = true;
    } else if (current && key === "locked") {
      current.locked = value === true ? true : value;
    }
  }

  if (current) {
    records.push(current);
  }
  return records;
}

export async function getWorktreeFacts({ cwd, gitClient = createGitClient({ cwd }) } = {}) {
  const result = await gitClient.run(["worktree", "list", "--porcelain", "-z"], { cwd });
  const records = parseWorktreePorcelain(result.stdout);

  return Promise.all(records.map(async (record) => {
    const exists = await stat(record.path).then((entry) => entry.isDirectory(), () => false);
    if (!exists) {
      return { ...record, exists: false, clean: false, dirty: false };
    }
    if (record.bare) {
      return { ...record, exists: true, clean: true, dirty: false };
    }
    const status = await gitClient.run(["status", "--porcelain=v1", "-z", "--untracked-files=all"], {
      cwd: record.path
    });
    return { ...record, exists: true, clean: status.stdout.length === 0, dirty: status.stdout.length > 0 };
  }));
}

export async function getWorktreeFact(worktreePath, options = {}) {
  const {
    realpathImpl = realpath,
    platform = process.platform,
    ...factOptions
  } = options;
  const canonicalize = async (candidate) => {
    const absolute = resolve(candidate);
    let existingAncestor = absolute;
    const missingSegments = [];
    let canonical = null;
    while (canonical === null) {
      try {
        canonical = resolve(await realpathImpl(existingAncestor), ...missingSegments);
      } catch {
        const parent = dirname(existingAncestor);
        if (parent === existingAncestor) {
          canonical = absolute;
        } else {
          missingSegments.unshift(basename(existingAncestor));
          existingAncestor = parent;
        }
      }
    }
    const normalized = normalizeGitPath(canonical);
    return platform === "win32" ? normalized.toLowerCase() : normalized;
  };
  const target = await canonicalize(worktreePath);
  const worktrees = await getWorktreeFacts(factOptions);
  for (const worktree of worktrees) {
    if (await canonicalize(worktree.path) === target) {
      return worktree;
    }
  }
  return null;
}

export { parseWorktreePorcelain };
