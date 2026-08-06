import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { test } from "node:test";

import { getChangedFiles, getDiffFacts } from "../../src/git/diff-facts.mjs";
import {
  commitExists,
  getBaseCommitRelationship,
  getRepositoryFacts
} from "../../src/git/repository-facts.mjs";
import { getWorktreeFact, getWorktreeFacts } from "../../src/git/worktree-facts.mjs";

const execFileAsync = promisify(execFile);

async function git(cwd, args) {
  const result = await execFileAsync("git", args, { cwd, encoding: "utf8", windowsHide: true });
  return result.stdout.trim();
}

async function createRepository(t) {
  const root = await mkdtemp(join(tmpdir(), "agent-control-git-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await git(root, ["init", "--initial-branch=main"]);
  await git(root, ["config", "user.name", "Agent Control Tests"]);
  await git(root, ["config", "user.email", "agent-control@example.invalid"]);
  await mkdir(join(root, "src"));
  await writeFile(join(root, "src", "tracked.txt"), "initial\n", "utf8");
  await git(root, ["add", "src/tracked.txt"]);
  await git(root, ["commit", "-m", "initial"]);
  return root;
}

test("repository and commit facts detect branch, HEAD, missing commits, and ancestry", async (t) => {
  const root = await createRepository(t);
  const baseCommit = await git(root, ["rev-parse", "HEAD"]);
  const facts = await getRepositoryFacts({ cwd: join(root, "src") });

  assert.equal(facts.branch, "main");
  assert.equal(facts.head, baseCommit);
  assert.equal(facts.clean, true);
  assert.match(facts.root, /agent-control-git-/u);
  assert.equal(facts.root.includes("\\"), false);
  assert.equal(await commitExists(baseCommit, { cwd: root }), true);
  assert.equal(await commitExists("0000000000000000000000000000000000000000", { cwd: root }), false);

  await writeFile(join(root, "src", "tracked.txt"), "committed change\n", "utf8");
  await git(root, ["add", "src/tracked.txt"]);
  await git(root, ["commit", "-m", "change"]);
  const relationship = await getBaseCommitRelationship(baseCommit, "HEAD", { cwd: root });
  assert.equal(relationship.matched, true);
  assert.equal(relationship.mergeBase, baseCommit);
});

test("diff facts combine committed, staged, unstaged, and untracked files", async (t) => {
  const root = await createRepository(t);
  const baseCommit = await git(root, ["rev-parse", "HEAD"]);

  await writeFile(join(root, "src", "committed.txt"), "committed\n", "utf8");
  await git(root, ["add", "src/committed.txt"]);
  await git(root, ["commit", "-m", "committed file"]);
  await writeFile(join(root, "src", "staged.txt"), "staged\n", "utf8");
  await git(root, ["add", "src/staged.txt"]);
  await writeFile(join(root, "src", "tracked.txt"), "unstaged\n", "utf8");
  await writeFile(join(root, "untracked.txt"), "untracked\n", "utf8");

  assert.deepEqual(await getChangedFiles({ cwd: root, baseCommit }), [
    "src/committed.txt",
    "src/staged.txt",
    "src/tracked.txt",
    "untracked.txt"
  ]);
  const diffFacts = await getDiffFacts({ cwd: root, baseCommit });
  assert.deepEqual(diffFacts.untrackedFiles, ["untracked.txt"]);

  const repositoryFacts = await getRepositoryFacts({ cwd: root });
  assert.equal(repositoryFacts.dirty, true);
  assert.equal(repositoryFacts.clean, false);
});

test("worktree facts report branch and cleanliness for each worktree", async (t) => {
  const root = await createRepository(t);
  const worktree = join(root, "..", `agent-control-worktree-${Date.now()}`);
  t.after(() => rm(worktree, { recursive: true, force: true }));
  await git(root, ["worktree", "add", "-b", "topic", worktree]);

  let facts = await getWorktreeFacts({ cwd: root });
  const topic = facts.find((fact) => fact.branch === "topic");
  assert.ok(topic);
  assert.equal(topic.clean, true);
  assert.equal(topic.path.includes("\\"), false);

  await writeFile(join(worktree, "dirty.txt"), "dirty\n", "utf8");
  const dirtyTopic = await getWorktreeFact(worktree, { cwd: root });
  assert.equal(dirtyTopic.dirty, true);
  assert.equal(dirtyTopic.clean, false);

  await rm(worktree, { recursive: true, force: true });
  const missingTopic = await getWorktreeFact(worktree, { cwd: root });
  assert.equal(missingTopic.exists, false);
  assert.equal(missingTopic.clean, false);
});
