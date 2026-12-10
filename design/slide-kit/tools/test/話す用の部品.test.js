// 話す用の時だけ効く部品の注意とノートのテスト。実行：NODE_PATH=<node_modules> node --test tools/test/話す用の部品.test.js
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { apply, presetFor } = require("../見せ方を当てる.js");

const ROOT = path.join(__dirname, "..", "..");
const base = path.join(ROOT, "スライドの設定.yaml");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "talk-"));
const talk = path.join(tmp, "話す用.yaml");
fs.writeFileSync(talk, apply(fs.readFileSync(base, "utf8"), presetFor("", "話す用")));

async function build(settings) {
  const kit = require(path.join(ROOT, "スライドの部品.js"))(settings);
  const s = await kit.content("9月は西日本が伸び、九州と東日本は前月を下回った");
  kit.bar(s, { labels: ["東", "西", "九"], values: [1, 2, 3], x: kit.M, y: 2, w: 7, h: 4 });
  kit.table(s, { header: ["a", "b"], rows: [["1", "2"]], y: 2, x: 8, w: 4, colW: [2, 2] });
  kit.bigNumbers(s, [{ label: "a", value: "1" }, { label: "b", value: "2" }, { label: "c", value: "3" }, { label: "d", value: "4" }], { y: 5.5, h: 1 });
  kit.notes(s, ["表の数：東 1・西 2・九 3"]);
  const warns = [];
  const orig = console.warn;
  console.warn = (m) => warns.push(String(m));
  try { await kit.finish(path.join(tmp, path.basename(settings) + ".pptx")); } finally { console.warn = orig; }
  return warns;
}

test("話す用では、グラフと表が同じページ・大きな数字が4つで注意が出る", async () => {
  const w = await build(talk);
  assert.ok(w.some((x) => x.includes("グラフと表が並んでいる")), w.join("\n"));
  assert.ok(w.some((x) => x.includes("大きな数字が4つ")), w.join("\n"));
});

test("読ませる用（何も当てない設定）では、その注意は出ない", async () => {
  const w = await build(base);
  assert.ok(!w.some((x) => x.includes("話す用")), w.join("\n"));
});

test("ノートは PPTX の発表者のノートに入る", async () => {
  await build(talk);
  const JSZip = require("jszip");
  const zip = await JSZip.loadAsync(fs.readFileSync(path.join(tmp, "話す用.yaml.pptx")));
  const notes = Object.keys(zip.files).filter((f) => /notesSlides\/notesSlide\d+\.xml$/.test(f));
  const texts = await Promise.all(notes.map((f) => zip.file(f).async("string")));
  assert.ok(texts.some((t) => t.includes("表の数：東 1・西 2・九 3")));
});
