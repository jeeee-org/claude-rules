// 構成表（構成.md）の検査：「枚目」で始まる列がある表に「中身の形」の列があり、どの行にも書かれているかを見る。
// 中身の形は、手引きの「中身の形 → 型」の表の左の列の言い方で書く。書いてから型（部品）を選ぶため。
// 実行：node tools/構成の検査.js <構成.md>   注意は「注意：」で始まる行に出す。終わり方はいつも0
const fs = require("fs");

const cellsOf = (line) => line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
const isSep = (cells) => cells.every((c) => /^:?-{2,}:?$/.test(c));

// 構成表の頭の行（「見せ方：話す用」「時間・枚数：15分」など）。値の後ろの括弧（推した訳）は外す
function headValue(text, key) {
  const m = text.match(new RegExp(`^\\s*[-*]?\\s*${key}[^：:\\n]*[：:]\\s*([^\\n（(]*)`, "m"));
  return m ? m[1].trim() : null;
}

// 見せ方が話す用の時の決まり：枚数は時間から（1分に約0.7枚が上限。少ないのはよい）、中扉は11枚以上の時だけ
function checkTalk(text, rows, warns) {
  const mode = headValue(text, "見せ方");
  if (!mode || !mode.startsWith("話す用")) return;
  const t = headValue(text, "時間");
  const min = t && t.match(/(\d+)\s*分/);
  if (min) {
    const want = Math.round(Number(min[1]) * 0.7), slack = Math.max(2, Math.round(want * 0.2));
    if (rows.length > want + slack) warns.push(`話す用で時間が${min[1]}分なのに${rows.length}枚（${want}枚前後が上限。1分に約0.7枚。元ネタの長さで決めない）`);
  }
  const chapters = rows.filter((r) => /中扉|章の区切り|chapter/.test(r.join(" "))).length;
  if (rows.length <= 10 && chapters > 0) warns.push(`話す用で${rows.length}枚なのに中扉が${chapters}枚ある（10枚以下は中扉を使わず、章の名前 kit.part だけにする。枚数を中扉で埋めない）`);
  if (rows.length > 10 && chapters === 0) warns.push("話す用で11枚以上なのに中扉が無い（章が3つ以上なら章の区切りに kit.chapter を入れ、構成表の中身の形に「中扉」と書く）");
}

// 話の型ごとに要るページ（構成表の中身の形の頭の【】）。頭に「話の型：」が無ければ見ない（結論からの今の作り方のまま）
const STORY = {
  "結論から": ["要点"],
  "中立に報告": ["範囲", "分かったこと", "論点"],
  "教える": ["分かること", "確かめの問い"],
  "ストーリー": ["困っていた場面", "どうなったか", "これから"],
  "報告の並び": ["概要", "前提", "結果のまとめ", "掘り下げ"],   // 見せ方「報告用」の並び（11/27）。最後は【次の手】か【論点】
};
function checkStory(text, rows, warns) {
  const kind = headValue(text, "話の型");
  if (!kind) return;
  const k = Object.keys(STORY).find((x) => kind.startsWith(x));
  if (!k) { warns.push(`話の型「${kind}」は無い（${Object.keys(STORY).join("・")}のどれか）`); return; }
  const all = rows.map((r) => r.join(" ")).join("\n");
  for (const need of STORY[k]) if (!all.includes(`【${need}】`)) warns.push(`話の型が${k}なのに【${need}】のページが無い（構成表の中身の形の頭に【${need}】と書く）`);
  if (k === "中立に報告" && /示唆|次のステップ|【勧め】/.test(all)) warns.push("話の型が中立に報告なのに、示唆・次のステップのページがある（勧めを書かず、論点にする）");
}

// 見せ方が報告用の時の決まり（11/27）：話の型は報告の並び、本文は4〜6枚（表紙は数えない）、最後は【次の手】（中立なら【論点】）
function checkReport(text, rows, warns) {
  const mode = headValue(text, "見せ方");
  if (!mode || !mode.startsWith("報告用")) return;
  const kind = headValue(text, "話の型") || "";
  if (!kind.startsWith("報告の並び")) warns.push(`見せ方が報告用なのに、話の型が「${kind}」（報告用は「話の型：報告の並び」。概要→前提→結果のまとめ→掘り下げ→次の手）`);
  const body = rows.filter((r) => !/表紙/.test(r.join(" ")));
  if (body.length < 4 || body.length > 6) warns.push(`報告用で本文が${body.length}枚（4〜6枚。表紙は数えない）`);
  const all = rows.map((r) => r.join(" ")).join("\n");
  if (!/【次の手】|【論点】/.test(all)) warns.push("報告用なのに【次の手】が無い（最後のページか、最後の掘り下げのページの中身の形に【次の手】と書く。中立に渡すなら【論点】）");
}

// 見た目の案（3案）が構成表にある時は、同じ台本を3つのデザインに当てるので、見出しを30字までにする（11/20）
function checkPlans(text, head, rows, warns) {
  if (!/^\s*見た目の案/m.test(text)) return;
  const n = (text.match(/^\s*[1-3１-３][.．]\s*\S/gm) || []).length;
  if (n < 3) warns.push("見た目の案が3つ無い（構成表の頭の「見た目の案」の下に 1.〜3. で書く）");
  const col = head.findIndex((c) => c.startsWith("見出し"));
  if (col < 0) return;
  rows.forEach((r) => { const h = (r[col] || "").replace(/\\n/g, ""); if ([...h].length > 30) warns.push(`見出しが30字を超える（${[...h].length}字）：${h}（3案のどのデザインでも1行に収めるため30字まで）`); });
}

// 構成表の頭の4行（聞き取り。答えが無ければ推した値）。無い行を注意に出す（11/20）
const HEAD = ["見せ方", "話の型", "聞き手", "時間"];
function checkHead(text, warns) {
  const miss = HEAD.filter((k) => headValue(text, k) === null);
  if (miss.length) warns.push(`構成表の頭に${miss.map((k) => (k === "時間" ? "「時間・枚数：」" : `「${k}：」`)).join("・")}の行が無い（頼みに無ければ元ネタから推して書き、「（推した：訳）」を添える）`);
}

function check(text) {
  const warns = [];
  const lines = text.split("\n");
  let found = false, headCells = [];
  const rows = [];
  for (let i = 0; i < lines.length; i++) {
    if (!/^\s*\|/.test(lines[i])) continue;
    const head = cellsOf(lines[i]);
    headCells = head;
    if (!head.some((c) => c.startsWith("枚目")) || !lines[i + 1] || !isSep(cellsOf(lines[i + 1]))) continue;
    found = true;
    const col = head.findIndex((c) => c.includes("中身の形"));
    if (col < 0) { warns.push("構成表に「中身の形」の列が無い。「枚目｜中身の形｜見出し｜型｜使う中身」の形にし、1枚ずつ中身の形を書いてから型を選ぶ"); break; }
    for (let j = i + 2; j < lines.length && /^\s*\|/.test(lines[j]); j++) {
      const row = cellsOf(lines[j]), v = (row[col] || "").replace(/[-—–ー]/g, "").trim();
      rows.push(row);
      if (!v) warns.push(`構成表の${row[head.findIndex((c) => c.startsWith("枚目"))] || j - i - 1}枚目に「中身の形」が無い（手引きの「中身の形 → 型」の表の左の列から選ぶ）`);
    }
    break;
  }
  if (!found) warns.push("構成表（「枚目」の列がある表）が見つからない。「枚目｜中身の形｜見出し｜型｜使う中身」の表を構成.mdに書く");
  else { checkHead(text, warns); checkTalk(text, rows, warns); checkStory(text, rows, warns); checkReport(text, rows, warns); checkPlans(text, headCells, rows, warns); }
  return warns;
}

if (require.main === module) {
  const p = process.argv[2];
  if (!p || !fs.existsSync(p)) console.log(`注意：構成表が無い（台本と同じ場所に構成.mdを書く）：${p || ""}`);
  else check(fs.readFileSync(p, "utf8")).forEach((w) => console.log("注意：" + w));
}
module.exports = { check, headValue };
