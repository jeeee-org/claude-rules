const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs"), os = require("os"), path = require("path");
const { diff, sync } = require("../スキルを揃える.js");

test("正本を写すと違いが無くなり、正本だけを直すと違いが出る", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "スキル-"));
  const skill = path.join(root, ".claude/skills/a");
  fs.mkdirSync(skill, { recursive: true });
  fs.writeFileSync(path.join(skill, "SKILL.md"), "一");
  assert.deepStrictEqual(diff(root), [".agents/skills/a/SKILL.md：無い"]);
  sync(root);
  assert.deepStrictEqual(diff(root), []);
  fs.writeFileSync(path.join(skill, "SKILL.md"), "二");
  fs.writeFileSync(path.join(root, ".agents/skills/a/余り.md"), "x");
  assert.deepStrictEqual(diff(root), [".agents/skills/a/SKILL.md：中身が違う", ".agents/skills/a/余り.md：正本に無い"]);
});

test("リポのスキルの写しは正本と揃っている", () => {
  assert.deepStrictEqual(diff(), []);
});
