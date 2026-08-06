import assert from "node:assert/strict";
import { test } from "node:test";

import { parseNullDelimited } from "../../src/git/diff-facts.mjs";
import {
  GitClient,
  GitCommandError,
  assertReadOnlyGitArgs,
  normalizeGitPath
} from "../../src/git/git-client.mjs";
import { parseWorktreePorcelain } from "../../src/git/worktree-facts.mjs";

test("normalizes Windows separators to portable slashes", () => {
  assert.equal(normalizeGitPath("C:\\projects\\demo\\src\\index.mjs"), "C:/projects/demo/src/index.mjs");
  assert.deepEqual(parseNullDelimited("src\\one.mjs\0docs/two.md\0"), ["src/one.mjs", "docs/two.md"]);
});

test("requires argument arrays and rejects mutating Git operations", async () => {
  assert.throws(() => assertReadOnlyGitArgs("status"), TypeError);
  assert.throws(() => assertReadOnlyGitArgs(["reset", "--hard"]), GitCommandError);
  assert.throws(() => assertReadOnlyGitArgs(["checkout", "--", "file"]), GitCommandError);
  assert.throws(() => assertReadOnlyGitArgs(["push", "origin"]), GitCommandError);
  assert.throws(() => assertReadOnlyGitArgs(["branch", "-D", "topic"]), GitCommandError);
  assert.throws(() => assertReadOnlyGitArgs(["branch", "new-name"]), GitCommandError);
  assert.throws(() => assertReadOnlyGitArgs(["branch", "--set-upstream-to=origin/main"]), GitCommandError);
  assert.throws(() => assertReadOnlyGitArgs(["branch", "--unset-upstream"]), GitCommandError);
  assert.throws(() => assertReadOnlyGitArgs(["branch", "--edit-description"]), GitCommandError);
  assert.throws(() => assertReadOnlyGitArgs(["worktree", "remove", "path"]), GitCommandError);
  assert.doesNotThrow(() => assertReadOnlyGitArgs(["status", "--porcelain=v1"]));

  const client = new GitClient();
  await assert.rejects(client.run(["merge", "topic"]), /not allowed/u);
});

test("parses worktree porcelain output", () => {
  const output = [
    "worktree C:/repo",
    "HEAD abc123",
    "branch refs/heads/main",
    "worktree C:/repo-topic",
    "HEAD def456",
    "detached",
    "locked maintenance",
    ""
  ].join("\0");

  assert.deepEqual(parseWorktreePorcelain(output), [
    {
      path: "C:/repo",
      head: "abc123",
      branch: "main",
      detached: false,
      bare: false,
      locked: false
    },
    {
      path: "C:/repo-topic",
      head: "def456",
      branch: null,
      detached: true,
      bare: false,
      locked: "maintenance"
    }
  ]);
});

test("Git errors retain structured command diagnostics", async () => {
  const client = new GitClient({ cwd: "directory-that-does-not-exist" });
  await assert.rejects(
    client.run(["status", "--short"]),
    (error) => error instanceof GitCommandError && error.args[0] === "status" && error.cwd === "directory-that-does-not-exist"
  );
});
