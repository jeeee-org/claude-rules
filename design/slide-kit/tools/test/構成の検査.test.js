const test = require("node:test");
const assert = require("node:assert");
const { check: check0 } = require("../構成の検査.js");
// 頭の4行の注意（聞き取り）は下の1件で見る。ほかのテストは表の中身だけを見る
const check = (t) => check0(t).filter((w) => !w.startsWith("構成表の頭に"));

test("中身の形の列があり、全部の行に書かれていれば注意なし", () => {
  const md = "# 構成\n| 枚目 | 中身の形 | 見出し | 型 | 使う中身 |\n|---|---|---|---|---|\n| 1 | 表紙 | 題 | cover | 題 |\n| 2 | 手順の分かれ道 | 申請は状態で分かれる | flow | 2節 |\n";
  assert.deepStrictEqual(check(md), []);
});

test("中身の形の列が無ければ注意", () => {
  const md = "| 枚目 | 見出し | 型 |\n|---|---|---|\n| 1 | 題 | cover |\n";
  assert.strictEqual(check(md).length, 1);
  assert.match(check(md)[0], /列が無い/);
});

test("空の行・線だけの行を挙げる", () => {
  const md = "| 枚目 | 中身の形 | 見出し |\n|---|---|---|\n| 1 | 表紙 | 題 |\n| 2 |  | 要点 |\n| 3 | — | 推移 |\n";
  const w = check(md);
  assert.strictEqual(w.length, 2);
  assert.match(w[0], /2枚目/);
  assert.match(w[1], /3枚目/);
});

test("節の対応の表（枚目の列が無い）は見ない。構成表が無ければ注意", () => {
  const md = "| 元ネタの節 | 入れた枚目 |\n|---|---|\n| 1. はじめに | 2 |\n";
  assert.match(check(md)[0], /見つからない/);
  const both = "| 枚目 | 中身の形 |\n|---|---|\n| 1 | 表紙 |\n\n" + md;
  assert.deepStrictEqual(check(both), []);
  assert.strictEqual(check("文だけ").length, 1);
});

test("話す用：時間の上限を超えた枚数・10枚以下の中扉・11枚以上で中扉なしを注意に出す。読ませる用と見せ方の無い表は今のまま", () => {
  const table = (n, chap = []) => "|枚目|中身の形|見出し|\n|--|--|--|\n" + Array.from({ length: n }, (_, i) => `|${i + 1}|${chap.includes(i + 1) ? "中扉" : "要点"}|x|`).join("\n");
  const talk = (m) => `見せ方：話す用（推した：会議で話す）\n時間・枚数：${m}分\n\n`;
  const w1 = check(talk(15) + table(18));
  assert.ok(w1.some((w) => w.includes("15分なのに18枚")), w1.join("\n"));
  assert.ok(w1.some((w) => w.includes("中扉が無い")));
  assert.deepStrictEqual(check(talk(15) + table(7)), []);   // 少ないのはよい
  assert.ok(check(talk(15) + table(10, [2, 6])).some((w) => w.includes("中扉が2枚")));
  assert.deepStrictEqual(check(talk(30) + table(20, [2, 9, 15])), []);
  assert.deepStrictEqual(check("見せ方：読ませる用\n時間・枚数：15分\n\n" + table(18)), []);
  assert.deepStrictEqual(check(table(18)), []);
});

test("話の型：型ごとに要るページが無ければ注意。中立に報告に示唆があれば注意。話の型が無ければ見ない", () => {
  const t = (head, forms) => head + "\n\n|枚目|中身の形|見出し|\n|--|--|--|\n" + forms.map((f, i) => `|${i + 1}|${f}|x|`).join("\n");
  assert.deepStrictEqual(check(t("話の型：結論から（推した）", ["表紙", "【要点】要点で、数字が2〜4つ", "内訳の大小"])), []);
  assert.ok(check(t("話の型：結論から", ["表紙", "内訳の大小"])).some((w) => w.includes("【要点】")));
  const n = check(t("話の型：中立に報告", ["表紙", "【範囲】表", "【分かったこと】カード", "示唆の帯"]));
  assert.ok(n.some((w) => w.includes("【論点】")) && n.some((w) => w.includes("示唆")), n.join("\n"));
  assert.deepStrictEqual(check(t("話の型：教える", ["表紙", "【分かること】カード", "【確かめの問い】問いと答え"])), []);
  assert.ok(check(t("話の型：ストーリー", ["表紙", "【困っていた場面】"])).some((w) => w.includes("【どうなったか】")));
  assert.ok(check(t("話の型：魅せる", ["表紙"])).some((w) => w.includes("無い")));
  assert.deepStrictEqual(check(t("# 構成", ["表紙", "内訳の大小"])), []);
});

test("聞き取り：頭の4行（見せ方・話の型・聞き手・時間・枚数）が無ければ注意。推した値でも書いてあればよい", () => {
  const table = "\n\n|枚目|中身の形|見出し|\n|--|--|--|\n|1|表紙|x|\n|2|【要点】要点で、数字が2〜4つ|x|";
  const ok = "見せ方：読ませる用（推した：配って読む）\n話の型：結論から（推した）\n聞き手：部長会（推した：宛先）\n時間・枚数：枚数は元ネタの長さで（時間の指定なし）";
  assert.deepStrictEqual(check0(ok + table), []);
  const w = check0("見せ方：読ませる用\n話の型：結論から" + table);
  assert.ok(w.some((x) => x.includes("「聞き手：」") && x.includes("「時間・枚数：」")), w.join("\n"));
});

test("見た目の案：構成表にある時は3案と、見出しの30字を見る。無い時は見ない", () => {
  const head = "見せ方：読ませる用\n話の型：結論から\n聞き手：部長会\n時間・枚数：枚数は元ネタの長さで\n";
  const plans = "見た目の案（話の型：結論から。3案とも同じ）：\n1. 雑誌×墨：端正な報告調\n2. 線×藍：線で区切る形\n3. 白×空色：明るい白地\n";
  const long = "あ".repeat(31);
  const table = (h) => `\n|枚目|中身の形|見出し|\n|--|--|--|\n|1|表紙|題|\n|2|【要点】要点で、数字が2〜4つ|${h}|`;
  assert.deepStrictEqual(check0(head + plans + table("9月は前月比+1.7%")), []);
  assert.ok(check0(head + plans + table(long)).some((w) => w.includes("30字を超える")));
  assert.deepStrictEqual(check0(head + table(long)), []);
  assert.ok(check0(head + "見た目の案：\n1. 雑誌×墨\n" + table("x")).some((w) => w.includes("3つ無い")));
});
