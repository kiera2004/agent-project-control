import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

import { makeTakeoverRepository } from "./takeover-test-helper.mjs";

const execFileAsync = promisify(execFile);
const binary = fileURLToPath(new URL("../../bin/agent-control.mjs", import.meta.url));

async function invoke(args, cwd) {
  try {
    const result = await execFileAsync(process.execPath, [binary, ...args], {
      cwd,
      encoding: "utf8",
      shell: false,
      windowsHide: true,
    });
    return { ...result, exitCode: 0 };
  } catch (error) {
    return { stdout: error.stdout ?? "", stderr: error.stderr ?? "", exitCode: error.code };
  }
}

test("binary routes every documented top-level command", async () => {
  const repository = await makeTakeoverRepository();
  const commands = [
    [["init", "--dry-run"], /Control plane already exists/u, 0],
    [["doctor", "--json"], /"summary"/u, 0],
    [["takeover", "--json"], /"recommendedNextSteps"/u, 0],
    [["work-item", "list"], /\[\]/u, 0],
    [["execution", "inspect", "EXE-UNKNOWN-001"], /Unknown Execution/u, 1],
  ];
  for (const [args, output, exitCode] of commands) {
    const result = await invoke(args, repository);
    assert.equal(result.exitCode, exitCode, `${args.join(" ")}: ${result.stderr}`);
    assert.match(`${result.stdout}\n${result.stderr}`, output);
  }
});

test("help lists the surface and unknown commands fail nonzero", async () => {
  const repository = await makeTakeoverRepository();
  const help = await invoke(["--help"], repository);
  assert.equal(help.exitCode, 0);
  for (const command of ["init", "doctor", "takeover", "work-item", "execution"]) {
    assert.match(help.stdout, new RegExp(`\\b${command}\\b`, "u"));
  }
  const unknown = await invoke(["develop"], repository);
  assert.equal(unknown.exitCode, 1);
  assert.match(unknown.stderr, /Unknown command: develop/u);
});
