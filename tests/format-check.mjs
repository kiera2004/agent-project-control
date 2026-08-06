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
  assert.equal(contents.includes("\r"), false, `${file} must use LF line endings`);
  assert.equal(contents.endsWith("\n"), true, `${file} must end with a newline`);
  assert.equal(/[ \t]+$/mu.test(contents), false, `${file} has trailing whitespace`);
}
