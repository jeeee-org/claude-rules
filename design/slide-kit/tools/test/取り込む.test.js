const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs"), os = require("os"), path = require("path");
const { install } = require("../取り込む.js");

const KIT = path.join(__dirname, "..", "..");

test("プロジェクトの2か所に、型の場所を書き込んだスキルを置く", () => {
  const proj = fs.mkdtempSync(path.join(os.tmpdir(), "取り込み-"));
  const done = install(proj);
  assert.deepStrictEqual(done.sort(), [".agents/skills/md-to-slides/SKILL.md", ".claude/skills/md-to-slides/SKILL.md"]);
  const t = fs.readFileSync(path.join(proj, ".claude/skills/md-to-slides/SKILL.md"), "utf8");
  assert.match(t, /^---\nname: md-to-slides/);                 // 前書きはそのまま
  assert.ok(t.includes(`型のフォルダ\`${KIT}\`（以下「型」）`));
  assert.ok(t.includes(`const TYPE = ${JSON.stringify(KIT)};`));
  assert.ok(!t.includes("3つ上のフォルダ"));
  assert.ok(!t.includes("<型のフォルダ>"));
  assert.match(t, /取り込んだ写し/);
  assert.ok(!fs.existsSync(path.join(proj, ".claude/skills/slide-kit-maintain")));
});

test("--maintain で直すスキルも入れ、もうあれば --force が無いと止まる", () => {
  const proj = fs.mkdtempSync(path.join(os.tmpdir(), "取り込み-"));
  install(proj, { maintain: true });
  const t = fs.readFileSync(path.join(proj, ".agents/skills/slide-kit-maintain/SKILL.md"), "utf8");
  assert.ok(t.includes(`型は\`${KIT}\`。パスはすべて型の直下から見たもの`));
  assert.throws(() => install(proj), /もうある/);
  assert.doesNotThrow(() => install(proj, { maintain: true, force: true }));
});
