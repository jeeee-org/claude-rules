// 色の組をデザインに当てる道具のテスト。実行：NODE_PATH=<node_modules> node --test tools/test/色を当てる.test.js
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const yaml = require("js-yaml");
const { apply, forDesign } = require("../色を当てる.js");
const { check } = require("../設定の検査.js");

const ROOT = path.join(__dirname, "..", "..");
const yamls = (d) => fs.readdirSync(path.join(ROOT, d)).filter((x) => x.endsWith(".yaml")).map((f) => path.join(ROOT, d, f));
const anyIcon = () => true;

test("どのデザインにどの色の組を当てても、検査を誤りも注意も無しで通る", () => {
  for (const d of yamls("デザイン")) for (const p of yamls("色")) {
    const text = fs.readFileSync(d, "utf8");
    const out = yaml.load(apply(text, forDesign(yaml.load(text).colors, yaml.load(fs.readFileSync(p, "utf8")).colors)));
    const r = check(out, { iconExists: anyIcon });
    assert.deepStrictEqual([r.errors, r.warnings], [[], []], `${path.basename(d)} × ${path.basename(p)}`);
  }
});

test("色の組の色だけが変わり、形・書体・良い悪いの色はデザインのまま", () => {
  const d = fs.readFileSync(path.join(ROOT, "デザイン", "シック.yaml"), "utf8");
  const pal = yaml.load(fs.readFileSync(path.join(ROOT, "色", "藍.yaml"), "utf8")).colors;
  const a = yaml.load(d), b = yaml.load(apply(d, pal));
  for (const k of ["base", "accent", "accent_light", "accent_pale", "on_dark_sub"]) assert.strictEqual(b.colors[k], pal[k], k);
  assert.deepStrictEqual(b.colors.categories, pal.categories);
  assert.deepStrictEqual(b.colors.heatmap_steps, pal.heatmap_steps);
  assert.deepStrictEqual([b.font, b.shape, b.header, b.sizes], [a.font, a.shape, a.header, a.sizes]);
  for (const k of ["good", "caution", "bad", "text", "sub", "muted", "pale", "line"]) assert.strictEqual(b.colors[k], a.colors[k], k);
});

test("コメントの行は残る", () => {
  const d = fs.readFileSync(path.join(ROOT, "スライドの設定.yaml"), "utf8");
  const out = apply(d, yaml.load(fs.readFileSync(path.join(ROOT, "色", "紫.yaml"), "utf8")).colors);
  const comments = (t) => t.split("\n").filter((l) => /^\s*#/.test(l));
  assert.deepStrictEqual(comments(out), comments(d));
});
