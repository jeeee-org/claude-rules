#!/usr/bin/env node
// 作った資料を、作った本人とは別の見直し役（既定は Sonnet）に、元ネタと見比べさせる。
// 見直し役に渡すのは、元ネタと、PPTXから取り出したスライドの文（枚目ごと）だけ。
// 実行：node tools/見直し役に見せる.js <元ネタ.md> <資料.pptx> <指摘.md>
// 見直し役の呼び方：
//   既定は claude（Claude Code）を -p で呼ぶ。モデルは環境変数 SLIDE_REVIEW_MODEL（既定 sonnet）
//   SLIDE_REVIEW_CMD があれば、その命令を sh -c で呼ぶ。頼みの文を標準入力に渡し、標準出力を答えとする
//   （例：codex exec --skip-git-repo-check - ／ gemini -p "" ／ agy -p "$(cat)" ／ grok -p "$(cat)"）。指摘.md の「見直し役」にはこの命令の文を書く
const fs = require("fs");
const { spawnSync } = require("child_process");
const { slidesOf } = require("./元ネタと照らす.js");

const ASK = `あなたは社内資料の見直し役です。下の「元ネタ」（マークダウン）から作ったスライドの文を、元ネタと1枚ずつ見比べ、食い違う所を全部挙げてください。

挙げる種類は3つです。
- 取り違え：何の数か（例：1件あたりの費用を「費用」と書く）、いつの数か（前回・今回・見込み）、どの案・対象の値か、を元ネタと違えている
- 言い過ぎ：元ネタの条件やぼかし（「〜なら」「〜の見込み」「〜とみられる」「可能性がある」）を落として言い切っている。元ネタに無い因果・比べ・強め（「〜のため」「最も」「大きく」）を足している
- 元ネタに無いこと：元ネタに無い数字・事実・判断

数字の入った文は1つ残らず、何の数か・いつの数か・どの案や対象の値かを、元ネタの文と1つずつ照らしてください。見出し・表・カードの短い文も同じです。

挙げないもの：意味が同じ言い換え、短くしただけの文、ぼかしや条件が言い方を変えて残っている文、元ネタの数から計算した差や比（計算が合っていれば）。迷うものは挙げてください（作った側が元ネタで1件ずつ確かめます）。

答えは次の表だけにしてください。食い違いが無ければ「食い違いなし」とだけ書きます。
| 枚目 | スライドの文 | 元ネタの文 | 種類 | 直し方 |
|---|---|---|---|---|
`;

function buildPrompt(md, slides) {
  const body = slides.map((paras, i) => `## ${i + 1}枚目\n` + paras.map((p) => `- ${p}`).join("\n")).join("\n\n");
  return `${ASK}\n# 元ネタ\n\n${md}\n\n# スライドの文\n\n${body}\n`;
}

// 見直し役の答えを、指摘の表のファイルにする。件数を返す
function writeReview(outPath, mdPath, pptxPath, model, answer) {
  answer = answer.trim();
  const n = (answer.match(/^\|\s*\d+(枚目)?\s*\|/gm) || []).length; // 見直し役は「5」とも「5枚目」とも書く
  fs.writeFileSync(outPath, `# 見直し役の指摘\n\n元ネタ：${mdPath}\n資料：${pptxPath}\n見直し役：${model}\n\n指摘ごとに、元ネタの文を自分で開いて確かめ、正しければ台本を直す。違うと思えば直さない。どちらにしたかを下の「扱い」に1行ずつ書く。\n\n${answer}\n\n## 扱い\n\n`);
  return n;
}

const USAGE = `使い方：node tools/見直し役に見せる.js <元ネタ.md> <資料.pptx> <指摘.md>
  見直し役を別の所で呼ぶ時（この道具からは呼ばない）：
    --prompt-only <元ネタ.md> <資料.pptx> <頼み.txt>              見直し役への頼みの文だけを書く
    --finish <元ネタ.md> <資料.pptx> <答え.txt> <指摘.md> <モデル名>  見直し役の答えを指摘の表にする`;

async function main() {
  const args = process.argv.slice(2);
  if (args[0] === "--prompt-only") {
    const [, mdPath, pptxPath, outPath] = args;
    if (!outPath) { console.error(USAGE); process.exit(1); }
    fs.writeFileSync(outPath, buildPrompt(fs.readFileSync(mdPath, "utf8"), await slidesOf(pptxPath)));
    console.log(`頼み：${outPath}`);
    return;
  }
  if (args[0] === "--finish") {
    const [, mdPath, pptxPath, answerPath, outPath, model] = args;
    if (!model) { console.error(USAGE); process.exit(1); }
    const n = writeReview(outPath, mdPath, pptxPath, model, fs.readFileSync(answerPath, "utf8"));
    console.log(`指摘：${outPath}（${n}件）`);
    return;
  }
  const [mdPath, pptxPath, outPath] = args;
  if (!mdPath || !pptxPath || !outPath) {
    console.error(USAGE);
    process.exit(1);
  }
  const prompt = buildPrompt(fs.readFileSync(mdPath, "utf8"), await slidesOf(pptxPath));
  const cmd = process.env.SLIDE_REVIEW_CMD;
  const model = cmd || process.env.SLIDE_REVIEW_MODEL || "sonnet";
  const bin = cmd ? "sh" : process.env.CLAUDE_BIN || "claude";
  const argv = cmd ? ["-c", cmd] : ["-p", "--model", model, "--tools", ""];
  const r = spawnSync(bin, argv, { input: prompt, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
  if (r.status !== 0) {
    console.error(`見直し役を呼べなかった（${cmd || bin} の終わり方 ${r.status}）：${(r.stderr || r.error?.message || "").slice(0, 300)}`);
    process.exit(1);
  }
  const n = writeReview(outPath, mdPath, pptxPath, model, r.stdout);
  console.log(`指摘：${outPath}（${n}件）`);
}

if (require.main === module) main().catch((e) => { console.error(e.message); process.exit(1); });
module.exports = { buildPrompt, ASK, writeReview };
