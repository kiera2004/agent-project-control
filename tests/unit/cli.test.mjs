import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

import { runCli } from "../../src/cli/main.mjs";

const packageVersion = JSON.parse(await readFile(new URL("../../package.json", import.meta.url), "utf8")).version;

function captureIo() {
  const stdout = [];
  const stderr = [];
  return {
    io: {
      log: (message) => stdout.push(message),
      error: (message) => stderr.push(message)
    },
    stdout,
    stderr
  };
}

test("--help prints usage", async () => {
  const output = captureIo();

  assert.equal(await runCli(["--help"], output.io), 0);
  assert.match(output.stdout.join("\n"), /Usage:/);
  assert.deepEqual(output.stderr, []);
});

test("--version prints the package version", async () => {
  const output = captureIo();

  assert.equal(await runCli(["--version"], output.io), 0);
  assert.deepEqual(output.stdout, [packageVersion]);
  assert.deepEqual(output.stderr, []);
});

test("unknown options fail without throwing", async () => {
  const output = captureIo();

  assert.equal(await runCli(["--unknown"], output.io), 1);
  assert.equal(output.stdout.length, 0);
  assert.match(output.stderr.join("\n"), /Unknown option/);
});
