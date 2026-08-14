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
    const result = await execFileAsync(process.execPath, [binary, ...args], { cwd, encoding: "utf8", shell: false, windowsHide: true });
    return { ...result, exitCode: 0 };
  } catch (error) {
    return { stdout: error.stdout ?? "", stderr: error.stderr ?? "", exitCode: error.code };
  }
}

test("global review is read-only and supports JSON output", async () => {
  const repository = await makeTakeoverRepository();
  const result = await invoke(["review", "--json"], repository);
  assert.equal(result.exitCode, 0, result.stderr);
  const output = JSON.parse(result.stdout);
  assert.equal(output.due, true);
  assert.ok(["continue", "integrate", "reprioritize", "freeze_local_fix", "request_user_decision"].includes(output.recommendation));
  assert.deepEqual(output.signals.map((item) => item.code), ["completed_batch", "retry_hotspot", "path_churn", "stale_integration", "dirty_control_plane"]);
  const text = await invoke(["review"], repository);
  assert.equal(text.exitCode, 0, text.stderr);
  assert.match(text.stdout, /Recommendation: integrate/u);
});
