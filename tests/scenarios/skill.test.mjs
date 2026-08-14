import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import test from "node:test";

import YAML from "yaml";

const skillUrl = new URL("../../skill/", import.meta.url);

async function text(relativePath) {
  return readFile(new URL(relativePath, skillUrl), "utf8");
}

function frontmatter(source) {
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/u);
  assert.ok(match, "SKILL.md must start with YAML frontmatter");
  return YAML.parse(match[1]);
}

test("metadata triggers governance requests and excludes ordinary questions", async () => {
  const metadata = frontmatter(await text("SKILL.md"));
  assert.equal(metadata.name, "agent-project-control");
  for (const trigger of ["taking over", "creating or assigning", "invoking sub-agents", "coordinating multiple", "verifying whether"]) {
    assert.match(metadata.description, new RegExp(trigger, "iu"));
  }
  for (const nonTrigger of ["explaining code", "simple questions", "one-off code examples", "unrelated to software-project governance"]) {
    assert.match(metadata.description, new RegExp(nonTrigger, "iu"));
  }
  assert.doesNotMatch((await text("SKILL.md")).replace(/^---[\s\S]*?---/u, ""), /when to use|trigger conditions/iu);
});

test("controller flow fixes the CLI order and blocks missing Work Items", async () => {
  const source = await text("SKILL.md");
  const commands = [
    "agent-control doctor",
    "agent-control takeover",
    "agent-control work-item create",
    "agent-control execution register",
    "agent-control execution start",
    "agent-control execution collect",
    "agent-control execution test",
    "agent-control execution inspect",
    "agent-control execution decide",
    "agent-control execution close",
  ];
  let previous = -1;
  for (const command of commands) {
    const position = source.indexOf(command);
    assert.ok(position > previous, `${command} must appear in lifecycle order`);
    previous = position;
  }
  assert.match(source, /Refuse project-code changes until a valid Work Item exists/u);
  assert.match(source, /native platform sub-agent/u);
  assert.match(
    source,
    /execution decide <execution-id>[\s\S]*After `--retry`, run `agent-control execution retry <old-execution-id>[\s\S]*execution start <new-execution-id>[\s\S]*normal accept or reject path[\s\S]*execution close <execution-id>/u,
    "retry must create and start a new execution without replacing the normal accept/close path",
  );
});

test("Skill resolves governance before routing Minimal or Standard", async () => {
  const source = `${await text("SKILL.md")}\n${await text("references/controller-lifecycle.md")}`;
  const doctor = source.indexOf("agent-control doctor");
  const takeover = source.indexOf("agent-control takeover");
  const resolve = source.indexOf("Resolve governance");
  const minimalBegin = source.indexOf("agent-control work-item begin");
  const standardRegister = source.indexOf("agent-control execution register");

  assert.ok(doctor >= 0 && takeover > doctor && resolve > takeover);
  assert.ok(minimalBegin > resolve && standardRegister > minimalBegin);
  assert.match(source, /successful Minimal flow creates no Execution/iu);
  assert.match(source, /Missing profile fields mean `standard`/u);
  assert.match(source, /Enterprise \(`enterprise`\) is unsupported/iu);
  assert.match(source, /without verification it remains `unverified`/iu);
});

test("Skill escalates or stops unsafe Minimal work and preserves Standard snapshots", async () => {
  const source = [
    await text("SKILL.md"),
    await text("references/execution-contract.md"),
    await text("references/evidence-policy.md"),
  ].join("\n");
  for (const trigger of [
    "multiple Agents or writers",
    "active writer",
    "dependencies",
    "path",
    "detached",
    "dirty baseline",
    "failed check",
    "policy drift",
  ]) {
    assert.match(source, new RegExp(trigger, "iu"));
  }
  assert.match(source, /stop before status advancement/iu);
  assert.match(source, /immutable (?:registered )?policy snapshot/iu);
  assert.match(source, /retry[\s\S]*new snapshot/iu);
  assert.match(source, /Legacy `0\.1`[\s\S]*Standard[\s\S]*without (?:history )?rewriting/iu);
});

test("evidence policy rejects invalid evidence and trusts machine facts", async () => {
  const source = `${await text("SKILL.md")}\n${await text("references/evidence-policy.md")}`;
  assert.match(source, /machine facts as authoritative|Machine facts always win/iu);
  for (const blocker of ["failed tests", "boundary violations", "forbidden-path", "dirty write worktrees", "read-only changes", "false claims"]) {
    assert.match(source, new RegExp(blocker, "iu"));
  }
  assert.match(source, /Never accept[\s\S]*false claims/iu);
});

test("SKILL links exactly the six progressive references", async () => {
  const source = await text("SKILL.md");
  const expected = [
    "controller-lifecycle.md",
    "work-item-contract.md",
    "execution-contract.md",
    "evidence-policy.md",
    "git-isolation.md",
    "failure-handling.md",
  ];
  const files = (await readdir(new URL("references/", skillUrl))).sort();
  assert.deepEqual(files, [...expected].sort());
  for (const file of expected) assert.match(source, new RegExp(`\\(references/${file.replace(".", "\\.")}\\)`, "u"));
});

test("Skill delegates facts and persistence to CLI", async () => {
  const source = await text("SKILL.md");
  assert.match(source, /CLI responsible for validation, Git facts, tests, persistence, and lifecycle transitions/u);
  assert.match(source, /must not modify the Registry, Controller Decision, or project status/u);
  assert.doesNotMatch(source, /child_process|execFile|JSON\.stringify|writeFile/u);
});

test("Skill advances Work Item status only through explicit evidence-backed Controller actions", async () => {
  const source = `${await text("SKILL.md")}\n${await text("references/controller-lifecycle.md")}`;
  assert.match(source, /After dispatch[\s\S]*work-item set-status <work-item-id> --delivery-status in_progress/iu);
  assert.match(
    source,
    /accepted decision[\s\S]*--delivery-status implemented --assurance-level <evidence-supported-level>/iu,
  );
  assert.match(source, /rejected or retry-required decision must not advance delivery or assurance/iu);
  assert.match(source, /integrated[\s\S]*closed[\s\S]*explicit Controller/iu);
  assert.match(source, /accepted Execution never silently closes a Work Item/iu);
});

test("Skill bounds global review, local retries, and closeout", async () => {
  const source = [await text("SKILL.md"), await text("references/controller-lifecycle.md"), await text("references/failure-handling.md")].join("\n");
  assert.match(source, /Global Review[\s\S]*3.?5 completed Work Items/iu);
  assert.match(source, /local-fix circuit breaker/iu);
  assert.match(source, /three retries|three retries of one Work Item/iu);
  assert.match(source, /uncommitted control-plane|uncommitted.*Registry/iu);
  assert.match(source, /continue[\s\S]*integrate[\s\S]*reprioritize[\s\S]*freeze_local_fix[\s\S]*request_user_decision/isu);
  assert.match(source, /enterprise.*unsupported/iu);
});

test("OpenAI metadata is minimal and valid", async () => {
  const source = await text("agents/openai.yaml");
  const metadata = YAML.parse(source);
  assert.equal(metadata.interface.display_name, "Agent Project Control");
  assert.ok(metadata.interface.short_description.length >= 25 && metadata.interface.short_description.length <= 64);
  assert.match(metadata.interface.default_prompt, /\$agent-project-control/u);
  assert.equal(metadata.policy.allow_implicit_invocation, true);
  assert.deepEqual(Object.keys(metadata).sort(), ["interface", "policy"]);
  assert.doesNotMatch(source, /^dependencies:/mu);
  assert.doesNotMatch(source, /icon_(?:small|large)|brand_color/u);
});
