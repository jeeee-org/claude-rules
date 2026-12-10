const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs"), os = require("os"), path = require("path");
const pptxgen = require("pptxgenjs");
const { numbersOf, build, render } = require("../元ネタと照らす.js");

test("数の取り出し：桁の区切りと全角をそろえ、1桁の整数は数えない", () => {
  assert.deepStrictEqual(numbersOf("2026年度の売上は１２，３４０万円、伸びは3.5%、3つの案"), ["12340", "3.5"]);
});

test("元ネタに無い数と、消えたぼかしに印を付ける", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "照らす-"));
  const md = path.join(dir, "in.md"), deck = path.join(dir, "deck.pptx");
  fs.writeFileSync(md, "# 売上\n今期は1,000億円だった。来期の売上は1,200億円の見込み。\n## 費用\n1件あたりの費用は450円。\n");
  const pres = new pptxgen();
  const s = pres.addSlide();
  s.addText("来期の売上は1,200億円", { x: 0.5, y: 0.5, w: 8, h: 0.5 });
  s.addText("費用は450円、人は37人", { x: 0.5, y: 1.5, w: 8, h: 0.5 });
  await pres.writeFile({ fileName: deck });

  const rows = await build(md, deck);
  assert.strictEqual(rows.length, 2);
  assert.ok(rows[0].hedge, "見込みが消えた");
  assert.strictEqual(rows[0].hits[0].text, "来期の売上は1,200億円の見込み。");
  assert.strictEqual(rows[1].hits[0].no, 4);
  assert.strictEqual(rows[1].hits[0].head, "費用");
  assert.ok(rows[1].missing && !rows[1].hedge);
  const res = render(rows, md, deck);
  assert.strictEqual(res.missing, 1);
  assert.strictEqual(res.hedge, 1);
  assert.match(res.text, /\| 1 \| 費用は450円、人は37人 \| 450・37 \| 4・費用：1件あたりの費用は450円。 \| 元ネタに無い数：37 \|/);
});
