// 見た目の3案の道具のテスト（画像は作らず、設定と見出しの数え方だけ）。実行：NODE_PATH=<node_modules> node --test tools/test/案を並べる.test.js
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");
const yaml = require("js-yaml");
const { headings } = require("../案を並べる.js");
const { check } = require("../設定の検査.js");

const ROOT = path.join(__dirname, "..", "..");

test("--settings で3案の設定ができ、見出しの書体・話す用・会社の色が当たり、検査を通る", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "an-"));
  const plan = path.join(dir, "案.yaml");
  fs.writeFileSync(plan, "話の型: 結論から\n見せ方: 話す用\n案:\n  - { 名前: a, デザイン: 雑誌, 色: 墨 }\n  - { 名前: b, デザイン: 線, 色: 藍, 見出しの書体: \"Yu Mincho\" }\n  - { 名前: c, デザイン: 教科書, 色: 青緑 }\n");
  execFileSync("node", [path.join(ROOT, "tools", "案を並べる.js"), "--settings", plan, path.join(dir, "案")], { stdio: "pipe" });
  for (const n of [1, 2, 3]) {
    const cfg = yaml.load(fs.readFileSync(path.join(dir, "案", `案${n}`, "設定.yaml"), "utf8"));
    assert.ok(cfg.talk_rules, `案${n}に話す用`);
    const r = check(cfg, { iconExists: () => true });
    assert.deepStrictEqual(r.errors, [], `案${n}`);
  }
  assert.strictEqual(yaml.load(fs.readFileSync(path.join(dir, "案", "案2", "設定.yaml"), "utf8")).font.heading_face, "Yu Mincho");
  fs.writeFileSync(plan, "話の型: 結論から\n会社の色: 5B2C83\n案:\n  - { 名前: a, デザイン: 標準 }\n");
  execFileSync("node", [path.join(ROOT, "tools", "案を並べる.js"), "--settings", plan, path.join(dir, "会社")], { stdio: "pipe" });
  const c = yaml.load(fs.readFileSync(path.join(dir, "会社", "案1", "設定.yaml"), "utf8"));
  assert.strictEqual(c.colors.accent, "5B2C83");
});

test("台本の見出しを数える（kit.content の最初の引数）", () => {
  assert.deepStrictEqual(headings('const s = await kit.content("9月は前月比+1.7%"); kit.content(\'二つ目\', { icon: "x" });'), ["9月は前月比+1.7%", "二つ目"]);
});
