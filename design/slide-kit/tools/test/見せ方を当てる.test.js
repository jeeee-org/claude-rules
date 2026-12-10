// 見せ方を当てる道具のテスト。実行：NODE_PATH=<node_modules> node --test tools/test/見せ方を当てる.test.js
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const yaml = require("js-yaml");
const { apply, presetFor } = require("../見せ方を当てる.js");
const { apply: applyColor, forDesign } = require("../色を当てる.js");
const { check } = require("../設定の検査.js");

const ROOT = path.join(__dirname, "..", "..");
const yamls = (d) => fs.readdirSync(path.join(ROOT, d)).filter((x) => x.endsWith(".yaml")).map((f) => path.join(ROOT, d, f));
const anyIcon = () => true;

test("どのデザイン×色の組に話す用を当てても、検査を誤りも注意も無しで通る", () => {
  for (const d of yamls("デザイン")) for (const p of yamls("色")) {
    const text = fs.readFileSync(d, "utf8");
    const colored = applyColor(text, forDesign(yaml.load(text).colors, yaml.load(fs.readFileSync(p, "utf8")).colors));
    const out = yaml.load(apply(colored, presetFor(colored, "話す用")));
    const r = check(out, { iconExists: anyIcon });
    assert.deepStrictEqual([r.errors, r.warnings], [[], []], `${path.basename(d)} × ${path.basename(p)}`);
  }
});

test("話す用は字の大きさと見出しの字数と話す用の決まりだけが変わり、ほかの値とコメントは残る", () => {
  const text = fs.readFileSync(path.join(ROOT, "スライドの設定.yaml"), "utf8");
  const pre = presetFor(text, "話す用");
  const out = apply(text, pre), a = yaml.load(text), b = yaml.load(out);
  for (const [k, v] of Object.entries(pre.sizes)) assert.strictEqual(b.sizes[k], v, k);
  assert.strictEqual(b.sizes.cover_title, a.sizes.cover_title);
  assert.strictEqual(b.heading_max_chars, pre.heading_max_chars);
  assert.deepStrictEqual(b.talk_rules, pre.talk_rules);
  for (const k of ["colors", "font", "shape", "header", "table", "chart", "layout_rules", "icons"]) assert.deepStrictEqual(b[k], a[k], k);
  const comments = (t) => t.split("\n").filter((l) => /^\s*#/.test(l));
  assert.ok(comments(a ? text : "").every((c) => comments(out).includes(c)));
});

test("何も当てない設定には talk_rules が無い（部品は今のまま）", () => {
  for (const d of [...yamls("デザイン"), path.join(ROOT, "スライドの設定.yaml")]) assert.strictEqual(yaml.load(fs.readFileSync(d, "utf8")).talk_rules, undefined, d);
});
