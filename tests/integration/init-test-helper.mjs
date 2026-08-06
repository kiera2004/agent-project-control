import { execFile } from "node:child_process";
import { mkdtemp, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export async function makeRepository() {
  const directory = await mkdtemp(path.join(os.tmpdir(), "apc-init-"));
  await execFileAsync("git", ["init", "--quiet"], { cwd: directory });
  await execFileAsync("git", ["config", "user.email", "tests@example.invalid"], { cwd: directory });
  await execFileAsync("git", ["config", "user.name", "APC Tests"], { cwd: directory });
  await writeFile(path.join(directory, "README.md"), "fixture\n", "utf8");
  await execFileAsync("git", ["add", "README.md"], { cwd: directory });
  await execFileAsync("git", ["commit", "--quiet", "-m", "fixture"], { cwd: directory });
  return directory;
}

export async function status(directory) {
  return (await execFileAsync("git", ["status", "--porcelain=v1"], { cwd: directory })).stdout;
}
