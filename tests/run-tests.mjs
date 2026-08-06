import { spawnSync } from "node:child_process";
import { readdir, stat } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function insideRoot(candidate) {
  const relative = path.relative(root, candidate);
  return relative !== "" && !relative.startsWith("..") && !path.isAbsolute(relative);
}

async function collect(candidate, files) {
  let details;
  try {
    details = await stat(candidate);
  } catch {
    throw new Error(`Test input does not exist: ${path.relative(root, candidate)}`);
  }
  if (details.isFile()) {
    if (!candidate.endsWith(".test.mjs")) {
      throw new Error(`Test file must end with .test.mjs: ${path.relative(root, candidate)}`);
    }
    files.push(candidate);
    return;
  }
  if (!details.isDirectory()) {
    throw new Error(`Test input is not a file or directory: ${path.relative(root, candidate)}`);
  }
  const entries = await readdir(candidate, { withFileTypes: true });
  entries.sort((left, right) => left.name.localeCompare(right.name));
  for (const entry of entries) {
    if (entry.isSymbolicLink()) continue;
    const child = path.join(candidate, entry.name);
    if (entry.isDirectory()) await collect(child, files);
    else if (entry.isFile() && entry.name.endsWith(".test.mjs")) files.push(child);
  }
}

try {
  const inputs = process.argv.length > 2 ? process.argv.slice(2) : ["tests"];
  const files = [];
  for (const input of inputs) {
    const candidate = path.resolve(root, input);
    if (!insideRoot(candidate) || candidate.includes(`${path.sep}node_modules${path.sep}`)) {
      throw new Error(`Test input must remain inside the repository: ${input}`);
    }
    await collect(candidate, files);
  }
  const uniqueFiles = [...new Set(files)].sort((left, right) => left.localeCompare(right));
  if (uniqueFiles.length === 0) throw new Error("No *.test.mjs files found");
  const result = spawnSync(process.execPath, ["--test", ...uniqueFiles], {
    cwd: root,
    stdio: "inherit",
    shell: false,
  });
  if (result.error) throw result.error;
  if (result.signal) {
    process.stderr.write(`Test process terminated by signal ${result.signal}\n`);
    process.exitCode = 1;
  } else {
    process.exitCode = result.status ?? 1;
  }
} catch (error) {
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
}
