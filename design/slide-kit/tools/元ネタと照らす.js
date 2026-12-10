#!/usr/bin/env node
// 作ったPPTXの数字の入った文ごとに、元ネタのマークダウンの同じ数字のある行を並べた「照らし表」を作る。
// 作った人（または見直し役）が1行ずつ、何の数字か・どの時点か・どの案の値か・ぼかしが残っているかを確かめるための表。
// 実行：node tools/元ネタと照らす.js <元ネタ.md> <資料.pptx> <照らし表.md>
// 要るもの：NODE_PATH に jszip（pptxgenjs と一緒に入っている）
const fs = require("fs");
const JSZip = require("jszip");

// 元ネタに条件・ぼかしがあるのに、スライドの文に1つも無ければ印を付ける
const HEDGES = ["見込み", "みられ", "可能性", "想定", "予定", "目安", "仮の", "程度", "約", "前後", "条件", "場合", "なら", "限り", "かもしれ", "面がある", "推計", "試算", "暫定", "予測", "おそれ"];

const toHalf = (s) => s.replace(/[０-９．，％]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));
// 数の取り出し：桁の区切りを外し、1桁の整数（番号や「3つ」）と年（2026など、どの行にもあるので）は数えない
function numbersOf(text) {
  const out = new Set();
  for (const m of toHalf(text).matchAll(/\d[\d,]*(?:\.\d+)?/g)) {
    const n = m[0].replace(/,/g, "");
    if (/^\d$/.test(n) || /^(19|20)\d\d$/.test(n)) continue;
    out.add(n);
  }
  return [...out];
}
const hedgesIn = (s) => HEDGES.filter((h) => s.includes(h));

async function slidesOf(pptxPath) {
  const zip = await JSZip.loadAsync(fs.readFileSync(pptxPath));
  const names = Object.keys(zip.files).filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f));
  names.sort((a, b) => Number(a.match(/\d+/)[0]) - Number(b.match(/\d+/)[0]));
  const slides = [];
  for (const name of names) {
    const xml = await zip.file(name).async("string");
    const paras = [];
    for (const p of xml.match(/<a:p>[\s\S]*?<\/a:p>/g) || []) {
      const t = (p.match(/<a:t>([^<]*)<\/a:t>/g) || []).map((x) => x.slice(5, -6)).join("");
      const s = t.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').trim();
      if (s) paras.push(s);
    }
    slides.push(paras);
  }
  return slides;
}

// 元ネタを文に分ける（表の行は1行で1文）。行番号と、その文のある節の見出しを持たせる
function mdSentences(md) {
  let head = "";
  const out = [];
  md.split("\n").forEach((line, i) => {
    if (/^#{1,6}\s/.test(line)) head = line.replace(/^#+\s*/, "");
    const parts = line.trim().startsWith("|") ? [line] : line.split(/(?<=。)/);
    for (const t of parts) if (t.trim()) out.push({ no: i + 1, text: t.trim(), head, nums: numbersOf(t) });
  });
  return out;
}

const cell = (s) => s.replace(/\|/g, "／").replace(/\s+/g, " ");

// スライドの段落1つにつき1行。元ネタの文は、段落の数を多く含む順に2つまで並べる
async function build(mdPath, pptxPath) {
  const sents = mdSentences(fs.readFileSync(mdPath, "utf8")).filter((x) => x.nums.length);
  const slides = await slidesOf(pptxPath);
  const rows = [];
  slides.forEach((paras, si) => {
    for (const text of paras) {
      const nums = numbersOf(text);
      if (!nums.length || /^\d+$/.test(toHalf(text))) continue; // ページ番号だけの段落は外す
      const scored = sents.map((x) => ({ x, k: nums.filter((n) => x.nums.includes(n)).length })).filter((y) => y.k);
      scored.sort((a, b) => b.k - a.k || a.x.no - b.x.no);
      const hits = scored.slice(0, 2).map((y) => y.x);
      const missing = nums.filter((n) => !sents.some((x) => x.nums.includes(n)));
      const marks = [];
      if (missing.length) marks.push(`元ネタに無い数：${missing.join("・")}`);
      if (hits.length && hedgesIn(hits[0].text).length && !hedgesIn(text).length) marks.push(`ぼかし・条件が消えたかも（元ネタは「${hedgesIn(hits[0].text).join("・")}」）`);
      rows.push({ slide: si + 1, text, nums, hits, more: Math.max(0, scored.length - 2), marks, missing: missing.length > 0, hedge: marks.some((m) => m.startsWith("ぼかし")) });
    }
  });
  return rows;
}

function render(rows, mdPath, pptxPath) {
  const out = [];
  const missing = rows.filter((r) => r.missing).length;
  const hedge = rows.filter((r) => r.hedge).length;
  out.push(`# 照らし表`, ``, `元ネタ：${mdPath}`, `資料：${pptxPath}`, ``);
  out.push(`数の入った段落：${rows.length}／元ネタに無い数：${missing}／ぼかし・条件が消えたかも：${hedge}`, ``);
  out.push(`行ごとに確かめる：何の数字か（「1件あたりの費用」を「費用」にしていないか）／どの時点・どの案・どの対象の値か／元ネタの条件・ぼかしが残っているか。最後の列に「合う」か「直した」を書く。`, ``);
  out.push(`| 枚目 | スライドの文 | 数 | 元ネタの文（行番号・節：本文） | 印 | 確かめ |`);
  out.push(`|---|---|---|---|---|---|`);
  for (const r of rows) {
    const src = r.hits.map((h) => `${h.no}・${h.head}：${h.text}`).join("<br>") + (r.more ? `<br>ほか${r.more}か所` : "");
    out.push(`| ${r.slide} | ${cell(r.text)} | ${r.nums.join("・")} | ${cell(src) || "—"} | ${r.marks.join("／")} | |`);
  }
  return { text: out.join("\n") + "\n", missing, hedge, total: rows.length };
}

async function main() {
  const [mdPath, pptxPath, outPath] = process.argv.slice(2);
  if (!mdPath || !pptxPath || !outPath) {
    console.error("使い方：node tools/元ネタと照らす.js <元ネタ.md> <資料.pptx> <照らし表.md>");
    process.exit(1);
  }
  const res = render(await build(mdPath, pptxPath), mdPath, pptxPath);
  fs.writeFileSync(outPath, res.text);
  console.log(`照らし表：${outPath}（数の入った段落${res.total}・元ネタに無い数${res.missing}・ぼかし・条件が消えたかも${res.hedge}）`);
}

if (require.main === module) main().catch((e) => { console.error(e.message); process.exit(1); });
module.exports = { numbersOf, build, render, slidesOf };
