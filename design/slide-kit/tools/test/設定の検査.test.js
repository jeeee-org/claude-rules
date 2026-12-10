// 設定の検査のテスト。実行：NODE_PATH=<node_modules> node --test tools/test/
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const yaml = require("js-yaml");
const { check, contrast } = require("../設定の検査.js");

const ROOT = path.join(__dirname, "..", "..");
const load = (f) => yaml.load(fs.readFileSync(path.join(ROOT, f), "utf8"));
const base = () => load("スライドの設定.yaml");
const anyIcon = () => true;

test("標準の設定は誤り無しで通る", () => {
  const r = check(base(), { iconExists: anyIcon });
  assert.deepStrictEqual(r.errors, []);
  assert.deepStrictEqual(r.warnings, []);
});

test("例の設定（青緑）も誤り無しで通る", () => {
  const r = check(load("例/スライドの設定-例-青緑.yaml"), { iconExists: anyIcon });
  assert.deepStrictEqual(r.errors, []);
});

test("#付きの色は誤り", () => {
  const cfg = base(); cfg.colors.accent = "#2E86C1";
  assert.ok(check(cfg).errors.some((e) => e.includes("colors.accent")));
});

test("無い色の役目は誤り", () => {
  const cfg = base(); delete cfg.colors.good;
  assert.ok(check(cfg).errors.some((e) => e.includes("colors.goodが無い")));
});

test("10ptより小さい脚注は誤り", () => {
  const cfg = base(); cfg.sizes.note = 8;
  assert.ok(check(cfg).errors.some((e) => e.includes("sizes.note")));
});

test("見出しを大きくして字数を変えないと誤り", () => {
  const cfg = base(); cfg.sizes.heading = 32;
  assert.ok(check(cfg).errors.some((e) => e.includes("heading_max_chars")));
  cfg.heading_max_chars = 27;
  assert.ok(!check(cfg).errors.some((e) => e.includes("heading_max_chars")));
});

test("表紙の題を大きくして字数を変えないと誤り", () => {
  const cfg = base(); cfg.sizes.cover_title = 44;
  assert.ok(check(cfg).errors.some((e) => e.includes("cover_title_max_chars")));
  cfg.cover_title_max_chars = 19;
  assert.ok(!check(cfg).errors.some((e) => e.includes("cover_title_max_chars")));
});

test("見つからないアイコンは誤り", () => {
  const cfg = base(); cfg.icons.next.icon = "md/MdNoSuchIcon";
  const r = check(cfg, { iconExists: (n) => n !== "md/MdNoSuchIcon" });
  assert.ok(r.errors.some((e) => e.includes("icons.next.icon")));
});

test("アイコンの色に役目でない名前は誤り", () => {
  const cfg = base(); cfg.icons.done.color = "緑";
  assert.ok(check(cfg).errors.some((e) => e.includes("icons.done.color")));
});

test("同じアイコンを2つの意味に使うと注意", () => {
  const cfg = base(); cfg.icons.money.icon = cfg.icons.time.icon;
  assert.ok(check(cfg, { iconExists: anyIcon }).warnings.some((w) => w.includes("同じアイコン")));
});

test("薄い帯の色は、白の字が読みにくいと注意", () => {
  const cfg = base(); cfg.colors.base = "A9CDE9";
  assert.ok(check(cfg, { iconExists: anyIcon }).warnings.some((w) => w.includes("見出しの帯")));
});

test("ヒートマップの段は小さい順でないと誤り", () => {
  const cfg = base(); cfg.colors.heatmap_steps[2][0] = 5;
  assert.ok(check(cfg).errors.some((e) => e.includes("小さい順")));
});

test("明るさの比：白と黒は21", () => {
  assert.strictEqual(Math.round(contrast("FFFFFF", "000000")), 21);
});

test("カード・表の形と枠の形の値の誤り", () => {
  const cfg = base();
  cfg.shape = { card: "round", radius: 1, table_head: "dark" };
  cfg.header.style = "stripe";
  const r = check(cfg, { iconExists: anyIcon });
  for (const k of ["shape.card", "shape.radius", "shape.table_head", "header.style"]) assert.ok(r.errors.some((e) => e.startsWith(k)), k);
});

test("区分の色が良い・注意・悪いの色と同じなら注意", () => {
  const cfg = base();
  cfg.colors.categories[2].color = cfg.colors.good;
  const r = check(cfg, { iconExists: anyIcon });
  assert.ok(r.warnings.some((w) => w.includes("区分の色の3番目がgood")));
});

test("見出し・表紙・カードの新しい形と、地の色・見出しの色", () => {
  const ok = base();
  Object.assign(ok.header, { style: "bar", cover_style: "split" });
  Object.assign(ok, { cover_title_max_chars: 15, shape: { card: "bar", radius: 0, table_head: "fill", shadow: true } });
  assert.deepStrictEqual(check(ok, { iconExists: anyIcon }).errors, []);
  const bad = base();
  Object.assign(bad.header, { cover_style: "full" });
  Object.assign(bad, { shape: { shadow: "yes" } });
  Object.assign(bad.colors, { page: "#000" });
  const r = check(bad, { iconExists: anyIcon });
  for (const k of ["header.cover_style", "shape.shadow", "colors.page"]) assert.ok(r.errors.some((e) => e.startsWith(k)), k);
  // split は題の枠が狭いので、22字のままだと誤り
  const narrow = base();
  narrow.header.cover_style = "split";
  assert.ok(check(narrow, { iconExists: anyIcon }).errors.some((e) => e.startsWith("cover_title_max_chars")));
  // 濃い地に暗い字は注意
  const dark = base();
  dark.colors.page = "131A24";
  assert.ok(check(dark, { iconExists: anyIcon }).warnings.some((w) => w.includes("本文の字（text）と地の色")));
});

test("表の線の引き方とグラフの見た目の値", () => {
  const ok = base();
  ok.table = { style: "zebra" };
  Object.assign(ok.chart, { muted: "tint", axis_line: false });
  assert.deepStrictEqual(check(ok, { iconExists: anyIcon }).errors, []);
  const bad = base();
  bad.table = { style: "dots" };
  Object.assign(bad.chart, { muted: "blue", axis_line: "no" });
  const r = check(bad, { iconExists: anyIcon });
  for (const k of ["table.style", "chart.muted", "chart.axis_line"]) assert.ok(r.errors.some((e) => e.startsWith(k)), k);
});

test("カードの頭の形と表の先頭の列の値", () => {
  const ok = base();
  ok.shape = { card: "fill", radius: 0, table_head: "fill", card_head_style: "band" };
  ok.table = { style: "grid", first_col: "shade" };
  assert.deepStrictEqual(check(ok, { iconExists: anyIcon }).errors, []);
  const bad = base();
  bad.shape = { card: "fill", radius: 0, table_head: "fill", card_head_style: "box" };
  bad.table = { style: "grid", first_col: "color" };
  const r = check(bad, { iconExists: anyIcon });
  for (const k of ["shape.card_head_style", "table.first_col"]) assert.ok(r.errors.some((e) => e.startsWith(k)), k);
});
