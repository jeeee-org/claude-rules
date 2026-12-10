const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs"), os = require("os"), path = require("path");
const { checkPair, names } = require("../組み合わせの検査.js");

const ROOT = path.join(__dirname, "..", "..");

test("今あるデザインと色の組は、どの組み合わせでも誤りが無い", () => {
  for (const d of names("デザイン")) for (const c of names("色")) {
    assert.deepStrictEqual(checkPair(d, c).errors, [], `${d} × ${c}`);
  }
});

test("色の書き方を誤った色の組は、その組み合わせで誤りになる", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "組み合わせ-"));
  fs.mkdirSync(path.join(dir, "デザイン")); fs.mkdirSync(path.join(dir, "色"));
  fs.copyFileSync(path.join(ROOT, "デザイン", "標準.yaml"), path.join(dir, "デザイン", "標準.yaml"));
  const pal = fs.readFileSync(path.join(ROOT, "色", "藍.yaml"), "utf8").replace('accent: "3949AB"', 'accent: "39AB"');
  fs.writeFileSync(path.join(dir, "色", "壊れ.yaml"), pal);
  assert.ok(checkPair("標準", "壊れ", dir).errors.length > 0);
});
