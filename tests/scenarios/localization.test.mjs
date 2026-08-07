import test from "node:test";
import assert from "node:assert/strict";
import { access, readdir, readFile } from "node:fs/promises";
import path from "node:path";

const repositoryRoot = path.resolve(import.meta.dirname, "../..");
const chineseRoot = path.join(repositoryRoot, "docs", "zh-CN");
const hanPattern = /[\u3400-\u9fff]/u;

async function markdownFiles(directory, relative = "") {
  const entries = await readdir(path.join(directory, relative), { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const child = path.join(relative, entry.name);
    const portable = child.replaceAll("\\", "/");
    if (entry.isDirectory()) {
      if ([".git", "node_modules"].includes(entry.name) || portable === "docs/zh-CN") continue;
      files.push(...await markdownFiles(directory, child));
    } else if (entry.isFile() && entry.name.endsWith(".md")) {
      files.push(portable);
    }
  }
  return files;
}

function inlineCodeTokens(markdown) {
  return [...markdown.matchAll(/`([^`\r\n]+)`/gu)].map((match) => match[1]);
}

test("every English-only Markdown source has a mirrored Chinese edition", async () => {
  const sources = [];
  for (const relative of await markdownFiles(repositoryRoot)) {
    const content = await readFile(path.join(repositoryRoot, relative), "utf8");
    if (!hanPattern.test(content)) sources.push({ relative, content });
  }

  assert.ok(sources.length >= 30, "the repository should retain the documented English source set");
  for (const { relative, content } of sources) {
    const translatedPath = path.join(chineseRoot, relative);
    await access(translatedPath);
    const translated = await readFile(translatedPath, "utf8");
    assert.match(translated, hanPattern, `${relative} must have substantive Chinese text`);
    for (const token of new Set(inlineCodeTokens(content))) {
      assert.ok(translated.includes(`\`${token}\``), `${relative} must preserve inline code token: ${token}`);
    }
  }
});

test("Chinese editions stay outside machine discovery directories", async () => {
  const translated = await markdownFiles(chineseRoot);
  assert.ok(translated.length >= 30);
  assert.equal(translated.some((file) => file.startsWith("skill/")), true);
  assert.equal(translated.some((file) => file.startsWith(".agent-control/work-items/")), true);
  assert.ok(chineseRoot.startsWith(path.join(repositoryRoot, "docs") + path.sep));
});

test("governance profile guidance is substantive in both languages", async () => {
  const pairs = [
    ["README.md", "README.md"],
    ["docs/governance-profiles.md", "docs/governance-profiles.md"],
    ["skill/SKILL.md", "skill/SKILL.md"],
    ["templates/AGENTS.fragment.md", "templates/AGENTS.fragment.md"],
  ];
  for (const [sourcePath, translatedPath] of pairs) {
    const source = await readFile(path.join(repositoryRoot, sourcePath), "utf8");
    const translated = await readFile(path.join(chineseRoot, translatedPath), "utf8");
    for (const term of ["Minimal", "Standard", "Enterprise", "unverified"]) {
      assert.match(source, new RegExp(term, "u"), `${sourcePath} must document ${term}`);
      assert.match(translated, new RegExp(term, "u"), `${translatedPath} must mirror ${term}`);
    }
  }
});
