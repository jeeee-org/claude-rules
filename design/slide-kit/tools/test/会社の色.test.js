// 会社の色から設定を作り直す道具のテスト。実行：NODE_PATH=<node_modules> node --test tools/test/会社の色.test.js
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const yaml = require("js-yaml");
const { palette, rewrite, contrast } = require("../会社の色.js");
const { check } = require("../設定の検査.js");

const ROOT = path.join(__dirname, "..", "..");
const src = fs.readFileSync(path.join(ROOT, "スライドの設定.yaml"), "utf8");
const anyIcon = () => true;

test("濃い会社の色は、そのまま強調に使う", () => {
  const p = palette("0B6E4F");
  assert.strictEqual(p.colors.accent, "0B6E4F");
  assert.deepStrictEqual(p.notes, []);
});

test("明るい会社の色は、同じ色相で暗くして強調に使い、元の色は薄い強調に回す", () => {
  const p = palette("29ABE2");
  assert.strictEqual(p.colors.accent_light, "29ABE2");
  assert.ok(contrast(p.colors.accent, "FFFFFF") >= 3.6);
  assert.strictEqual(p.notes.length, 1);
});

test("--base を渡すと紺はその色", () => {
  assert.strictEqual(palette("0F8B8D", "2F3A45").colors.base, "2F3A45");
});

test("作り直した設定は、検査を誤りも注意も無しで通り、コメントと色以外の値は変わらない", () => {
  for (const color of ["29ABE2", "C8102E", "0B6E4F", "9C6B30", "F5A623"]) {
    const out = rewrite(src, palette(color));
    const r = check(yaml.load(out), { iconExists: anyIcon });
    assert.deepStrictEqual(r.errors, [], color);
    assert.deepStrictEqual(r.warnings, [], color);
    assert.strictEqual(out.split("\n").length, src.split("\n").length);
    const a = yaml.load(src), b = yaml.load(out);
    assert.deepStrictEqual(b.sizes, a.sizes);
    assert.strictEqual(b.colors.good, a.colors.good);
    assert.strictEqual(b.colors.heatmap_steps.length, a.colors.heatmap_steps.length);
  }
});

test("デザインの設定は、どれも検査を誤り無しで通る", () => {
  const dir = path.join(ROOT, "デザイン");
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".yaml"))) {
    const r = check(yaml.load(fs.readFileSync(path.join(dir, f), "utf8")), { iconExists: anyIcon });
    assert.deepStrictEqual(r.errors, [], f);
  }
});
