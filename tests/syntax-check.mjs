import { execFile } from "node:child_process";
import { readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const root = fileURLToPath(new URL("..", import.meta.url));
const ignored = new Set([".git", "node_modules"]);

async function modules(directory) {
  const result = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (ignored.has(entry.name)) continue;
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) result.push(...await modules(target));
    else if (/\.(?:js|mjs)$/u.test(entry.name)) result.push(target);
  }
  return result;
}

for (const file of await modules(root)) {
  await execFileAsync(process.execPath, ["--check", file], { cwd: root, shell: false, windowsHide: true });
}
