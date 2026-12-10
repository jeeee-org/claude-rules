// 見せ方「報告用」（11/27）の部品・道具のテスト。実行：NODE_PATH=<node_modules> node --test tools/test/報告用の部品.test.js
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const yaml = require("js-yaml");
const { apply, presetFor } = require("../見せ方を当てる.js");
const { apply: applyColor, forDesign } = require("../色を当てる.js");
const { check } = require("../設定の検査.js");
const { check: checkPlan } = require("../構成の検査.js");

const ROOT = path.join(__dirname, "..", "..");
const base = path.join(ROOT, "スライドの設定.yaml");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "report-"));
const report = path.join(tmp, "報告用.yaml");
fs.writeFileSync(report, apply(fs.readFileSync(path.join(ROOT, "デザイン", "報告.yaml"), "utf8"), presetFor("", "報告用")));
const yamls = (d) => fs.readdirSync(path.join(ROOT, d)).filter((x) => x.endsWith(".yaml")).map((f) => path.join(ROOT, d, f));

async function build(settings, page, env = {}) {
  const old = { ...process.env };
  Object.assign(process.env, env);
  const logs = [], warns = [];
  const ow = console.warn, ol = console.log;
  console.warn = (m) => warns.push(String(m)); console.log = (m) => logs.push(String(m));
  try {
    delete require.cache[require.resolve(path.join(ROOT, "スライドの部品.js"))];
    const kit = require(path.join(ROOT, "スライドの部品.js"))(settings);
    await page(kit);
    await kit.finish(path.join(tmp, `${Math.random().toString(36).slice(2)}.pptx`));
  } finally { console.warn = ow; console.log = ol; process.env = old; }
  return { warns, logs };
}

test("どのデザイン×色の組に報告用を当てても、検査を誤りも注意も無しで通る", () => {
  for (const d of yamls("デザイン")) for (const p of yamls("色")) {
    const text = fs.readFileSync(d, "utf8");
    const colored = applyColor(text, forDesign(yaml.load(text).colors, yaml.load(fs.readFileSync(p, "utf8")).colors));
    const r = check(yaml.load(apply(colored, presetFor(colored, "報告用"))), { iconExists: () => true });
    assert.deepStrictEqual([r.errors, r.warnings], [[], []], `${path.basename(d)} × ${path.basename(p)}`);
  }
});

test("報告用は字の大きさ・見出しの字数・グラフの強調しない色と報告用の決まりだけが変わる", () => {
  const text = fs.readFileSync(base, "utf8");
  const pre = presetFor(text, "報告用"), a = yaml.load(text), b = yaml.load(apply(text, pre));
  for (const [k, v] of Object.entries(pre.sizes)) assert.strictEqual(b.sizes[k], v, k);
  assert.strictEqual(b.chart.muted, "tint");
  assert.deepStrictEqual(b.report_rules, pre.report_rules);
  assert.strictEqual(b.talk_rules, undefined);
  for (const k of ["colors", "font", "shape", "header", "table", "layout_rules", "icons"]) assert.deepStrictEqual(b[k], a[k], k);
  assert.deepStrictEqual({ ...b.chart, muted: a.chart.muted }, a.chart);
});

test("話す用を当てた設定には report_rules もグラフの値の変更も入らない", () => {
  const text = fs.readFileSync(base, "utf8"), b = yaml.load(apply(text, presetFor(text, "話す用")));
  assert.strictEqual(b.report_rules, undefined);
  assert.deepStrictEqual(b.chart, yaml.load(text).chart);
});

test("報告用では、図と表が同じページ・導入の文が3行・何の数かの無い大きな数字で注意が出る", async () => {
  const { warns } = await build(report, async (kit) => {
    const s = await kit.content("ラベルを上に向けると、止める数は半分に");
    kit.lead(s, "あ".repeat(160));
    kit.bar(s, { labels: ["a", "b"], values: [1, 2], horizontal: true, x: kit.M, y: 2.6, w: 6, h: 3 });
    kit.marksTable(s, { header: ["見る物", "案A"], rows: [["速さ", { mark: "○", value: "2.1秒" }]], x: 7, w: 5.8, colW: [2.9, 2.9], y: 2.6 });
  });
  assert.ok(warns.some((w) => w.includes("図や表が2つ")), warns.join("\n"));
  assert.ok(warns.some((w) => w.includes("報告用は2行まで")), warns.join("\n"));
  assert.ok(warns.some((w) => w.includes("何の数か")), warns.join("\n"));
  assert.ok(warns.some((w) => w.includes("要の語の太字")), warns.join("\n"));
});

test("何も当てない設定では報告用の注意は出ず、表紙の無い資料でも節の誤りが出ない", async () => {
  const { warns, logs } = await build(base, async (kit) => {
    const s = await kit.content("ラベルを上に向けると、止める数は半分に");
    kit.lead(s, "**要の語**だけ太字の導入");
    kit.bar(s, { labels: ["a", "b"], values: [1, 2], x: kit.M, y: 2.3, w: 6, h: 3 });
    kit.table(s, { header: ["a", "b"], rows: [["1", "2"]], y: 2.3, x: 7, w: 5.8, colW: [2.9, 2.9] });
  });
  assert.ok(!warns.some((w) => w.includes("報告用")), warns.join("\n"));
  assert.ok(!logs.some((l) => l.includes("unable to find section")), logs.join("\n"));
});

test("導入の文の **語** は太字の字に分かれ、** は残らない", async () => {
  let texts = [];
  await build(report, async (kit) => {
    const s = await kit.content("見出し");
    kit.lead(s, "地の文と**要の語**の文");
    texts = s._slideObjects.filter((o) => o.text).map((o) => o.text);
  });
  const runs = texts.find((t) => Array.isArray(t) && t.some((r) => r.text === "要の語"));
  assert.ok(runs, JSON.stringify(texts));
  assert.ok(runs.find((r) => r.text === "要の語").options.bold);
  assert.ok(!runs.some((r) => r.text.includes("**")));
});

test("印の箱は○△×−だけ。ほかの字は注意", async () => {
  const { warns } = await build(report, async (kit) => {
    const s = await kit.content("見出し");
    kit.marksTable(s, { header: ["項目", "揃っているか"], rows: [["a", { mark: "○" }], ["b", { mark: "◆" }]], y: kit.AREA.top(false) });
    kit.legend(s, [{ mark: "○", text: "揃えた" }]);
  });
  assert.ok(warns.some((w) => w.includes("印「◆」")), warns.join("\n"));
  assert.strictEqual(warns.filter((w) => w.includes("印「○」")).length, 0);
});

test("PDFだけで渡す時に発表者のノートを使うと注意、ふだんは出ない", async () => {
  const page = async (kit) => { const s = await kit.content("見出し"); kit.notes(s, "補足"); };
  assert.ok((await build(base, page, { SLIDE_OUTPUT: "pdf" })).warns.some((w) => w.includes("PDFだけで渡すのに")));
  assert.ok(!(await build(base, page)).warns.some((w) => w.includes("PDFだけ")));
});

test("構成表：報告用は話の型が報告の並び、本文4〜6枚、要るページと次の手を見る", () => {
  const head = "見せ方：報告用\n話の型：報告の並び\n聞き手：所長\n時間・枚数：5枚\n";
  const row = (n, k) => `| ${n} | ${k} | 見出し${n} | 型 | 中身 |`;
  const table = (rows) => `| 枚目 | 中身の形 | 見出し | 型 | 使う中身 |\n|---|---|---|---|---|\n${rows.join("\n")}\n`;
  const good = table([row(1, "【概要】流れ"), row(2, "【前提】表"), row(3, "【結果のまとめ】表"), row(4, "【掘り下げ】内訳"), row(5, "【掘り下げ】【次の手】内訳")]);
  assert.deepStrictEqual(checkPlan(head + good), []);
  const w = checkPlan(head.replace("報告の並び", "結論から") + table([row(1, "【概要】流れ"), row(2, "【結果のまとめ】表"), row(3, "内訳")]));
  assert.ok(w.some((x) => x.includes("報告の並び")), w.join("\n"));
  assert.ok(w.some((x) => x.includes("本文が3枚")), w.join("\n"));
  assert.ok(w.some((x) => x.includes("【次の手】が無い")), w.join("\n"));
  assert.ok(!checkPlan("見せ方：読ませる用\n話の型：結論から\n聞き手：a\n時間・枚数：b\n" + table([row(1, "表紙"), row(2, "【要点】数字")])).some((x) => x.includes("報告用")));
});
