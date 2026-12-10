// 数字のタイルと表紙の数字の縮めのテスト。実行：NODE_PATH=<node_modules> node --test tools/test/数字のタイル.test.js
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");

const ROOT = path.join(__dirname, "..", "..");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "kpi-"));
const tiles = (n) => Array.from({ length: n }, (_, i) => ({ label: `数字${i + 1}`, value: "1,280万円", delta: i % 2 ? "−30万円（−2.3%）" : "+45万円（+1.7%）", note: "前月比" }));

async function build(settings, fn) {
  const kit = require(path.join(ROOT, "スライドの部品.js"))(settings);
  await fn(kit);
  const warns = [], orig = console.warn;
  console.warn = (m) => warns.push(String(m));
  try { await kit.finish(path.join(tmp, `${Date.now()}.pptx`)); } finally { console.warn = orig; }
  return warns;
}

test("6つのタイルは、どのデザインでも注意なしで入る。7つは注意", async () => {
  for (const d of fs.readdirSync(path.join(ROOT, "デザイン")).filter((x) => x.endsWith(".yaml"))) {
    const w = await build(path.join(ROOT, "デザイン", d), async (kit) => { const s = await kit.content("6つの数字のうち、前月より良くなったのは3つ"); kit.kpiTiles(s, tiles(6), { y: kit.AREA.top(false) }); });
    assert.deepStrictEqual(w, [], d);
  }
  const w7 = await build(path.join(ROOT, "スライドの設定.yaml"), async (kit) => { const s = await kit.content("7つの数字"); kit.kpiTiles(s, tiles(7), { y: kit.AREA.top(false) }); });
  assert.ok(w7.some((x) => x.includes("数字のタイルが7つ")));
});

test("表紙の数字は、入りきらない時に字を小さくして注意を出さない（とても長い時だけ注意）", async () => {
  const cfg = path.join(ROOT, "スライドの設定.yaml");
  const ok = await build(cfg, async (kit) => kit.cover("7〜9月の売上", "副題", { style: "figure", figure: { label: "3か月の合計", value: "7,895万円" } }));
  assert.deepStrictEqual(ok, []);
  const ng = await build(cfg, async (kit) => kit.cover("7〜9月の売上", "副題", { style: "figure", figure: { label: "x", value: "12,345,678万円の売上" } }));
  assert.ok(ng.some((x) => x.includes("表紙の数字")));
});
