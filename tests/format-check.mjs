import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const files = [
  "package.json",
  "bin/agent-control.mjs",
  "src/cli/main.mjs",
  "tests/format-check.mjs",
  "tests/unit/cli.test.mjs"
];

for (const file of files) {
  const contents = await readFile(new URL(`../${file}`, import.meta.url), "utf8");
  const normalized = contents.replaceAll("\r\n", "\n");

  assert.equal(normalized.includes("\r"), false, `${file} has invalid line endings`);
  assert.equal(normalized.endsWith("\n"), true, `${file} must end with a newline`);
  assert.equal(/[ \t]+$/mu.test(normalized), false, `${file} has trailing whitespace`);
}
