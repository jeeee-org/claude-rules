// 同じ組み方だけのページが3枚続いた時の注意（部品の finish が出す）を確かめる
const test = require("node:test");
const assert = require("node:assert");
const path = require("path");
const os = require("os");
const fs = require("fs");
const ROOT = path.join(__dirname, "..", "..");

async function warnsOf(build) {
  const kit = require(path.join(ROOT, "スライドの部品.js"))(path.join(ROOT, "スライドの設定.yaml"));
  await build(kit);
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "続き-")), "t.pptx");
  const got = [], orig = console.warn;
  console.warn = (m) => got.push(String(m));
  try { await kit.finish(out); } finally { console.warn = orig; }
  return got.filter((m) => m.includes("3枚続く"));
}
const cards = [{ head: "A", body: ["1"] }, { head: "B", body: ["2"] }];
const tbl = (h) => ({ header: [h, "値"], rows: [["a", "1"]], y: 1.9, colW: [6, 6.33] });

test("カードだけのページが3枚続くと注意、間に別の形があれば出ない", async () => {
  const w = await warnsOf(async (kit) => {
    kit.cover("題", "副題");
    for (let i = 0; i < 3; i++) await kit.cardsRow(await kit.content(`見出し${i}`), cards, { y: 1.9, h: 2 });
  });
  assert.strictEqual(w.length, 1);
  const w2 = await warnsOf(async (kit) => {
    kit.cover("題", "副題");
    await kit.cardsRow(await kit.content("1"), cards, { y: 1.9, h: 2 });
    await kit.iconList(await kit.content("2"), [{ head: "a", body: "1" }, { head: "b", body: "2" }, { head: "c", body: "3" }], { y: 1.9 });
    await kit.cardsRow(await kit.content("3"), cards, { y: 1.9, h: 2 });
  });
  assert.strictEqual(w2.length, 0);
});

test("表だけのページ：見出しの違う表が3枚なら注意、同じ表の続きなら出ない", async () => {
  const w = await warnsOf(async (kit) => {
    kit.cover("題", "副題");
    for (const h of ["甲", "乙", "丙"]) kit.table(await kit.content(h), tbl(h));
  });
  assert.strictEqual(w.length, 1);
  const w2 = await warnsOf(async (kit) => {
    kit.cover("題", "副題");
    for (const h of ["甲", "甲", "甲"]) kit.table(await kit.content(h), tbl(h));
  });
  assert.strictEqual(w2.length, 0);
});

test("下の帯を足しても、カードだけのページとして数える。横の段はカードと別に数える", async () => {
  const w = await warnsOf(async (kit) => {
    kit.cover("題", "副題");
    for (let i = 0; i < 2; i++) { const s = await kit.content(`見出し${i}`); await kit.cardsRow(s, cards, { y: 1.9, h: 2 }); await kit.callout(s, { text: "一言", y: 5.0 }); }
    await kit.stepsRow(await kit.content("段"), cards, { y: 1.9, h: 2 });
  });
  assert.strictEqual(w.length, 0);
});

test("脚注がほかの部品に重なると注意、離れていれば出ない", async () => {
  const kit = require(path.join(ROOT, "スライドの部品.js"))(path.join(ROOT, "スライドの設定.yaml"));
  kit.cover("題", "副題");
  const s1 = await kit.content("重なる");
  kit.table(s1, tbl("甲"));
  kit.note(s1, "表の上に重ねた注", 2.0);
  const s2 = await kit.content("離れる");
  kit.table(s2, tbl("乙"));
  kit.note(s2, "下の端の注");
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "脚注-")), "t.pptx");
  const got = [], orig = console.warn;
  console.warn = (m) => got.push(String(m));
  try { await kit.finish(out); } finally { console.warn = orig; }
  const w = got.filter((m) => m.includes("脚注"));
  assert.strictEqual(w.length, 1);
  assert.ok(w[0].includes("重なる"));
});

test("表紙の形：figure は数字が無ければ注意し、既定の形に戻す", async () => {
  const kit = require(path.join(ROOT, "スライドの部品.js"))(path.join(ROOT, "スライドの設定.yaml"));
  kit.cover("題", "副題", { style: "figure" });
  kit.cover("題", "副題", { style: "half" });
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "表紙-")), "t.pptx");
  const got = [], orig = console.warn;
  console.warn = (m) => got.push(String(m));
  try { await kit.finish(out); } finally { console.warn = orig; }
  assert.strictEqual(got.filter((m) => m.includes("figure")).length, 1);
});
