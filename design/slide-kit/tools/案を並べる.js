// 見た目の3案（テイストの3案）を、同じ短い台本（表紙と要点の2枚）で作り、1枚の画像に並べる（2026-11-20）。
// 実行：NODE_PATH=<node_modules> node tools/案を並べる.js <案.js> <案.yaml> <出力のフォルダ>
//       NODE_PATH=<node_modules> node tools/案を並べる.js --settings <案.yaml> <出力のフォルダ>   # 設定だけ（画像は作らない）
//   案.yaml：
//     話の型: 結論から
//     見せ方: 読ませる用            # 話す用・報告用なら、3案とも見せ方を当てる
//     （色: なし なら色の組を当てず、デザインの色のまま。報告のデザインを報告用で使う時。11/27）
//     会社の色: 5B2C83              # 任意。あれば色の組の代わりに、3案とも会社の色で作る
//     案:
//       - { 名前: 端正な報告調, デザイン: 雑誌, 色: 墨, 向く場: 会の後に読み返す報告 }
//       - { 名前: …, デザイン: 線, 色: 藍, 見出しの書体: "Yu Mincho", 向く場: … }
//       - …
// 出す物：<出力>/案<N>/設定.yaml（その案で全部を作る時に deck.js へ渡す設定）・<出力>/案<N>/ページ-*.png・<出力>/案.png（3案×2枚）。
// 注意（「注意：」で始まる行）：案が3つでない、同じデザインが2つ、見出しが30字を超える、作って見るの注意。注意が残ると終わり方2
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const yaml = require("js-yaml");

const ROOT = path.join(__dirname, "..");
const HEAD_MAX = 30;   // 3つのデザインのどれでも1行に収まる見出しの字数（雑誌は28ptで30字）

function settingsFor(an, top, dir) {
  const design = path.join(ROOT, "デザイン", `${an.デザイン}.yaml`);
  if (!fs.existsSync(design)) throw new Error(`デザイン「${an.デザイン}」が無い`);
  fs.mkdirSync(dir, { recursive: true });
  const out = path.join(dir, "設定.yaml");
  if (top.会社の色) execFileSync("node", [path.join(ROOT, "tools", "会社の色.js"), design, String(top.会社の色), out], { stdio: "pipe" });
  else if (an.色 === "なし") fs.copyFileSync(design, out);
  else {
    const color = path.join(ROOT, "色", `${an.色 || "紺と青"}.yaml`);
    if (!fs.existsSync(color)) throw new Error(`色の組「${an.色}」が無い`);
    execFileSync("node", [path.join(ROOT, "tools", "色を当てる.js"), design, color, out], { stdio: "pipe" });
  }
  if (an.見出しの書体) {
    const t = fs.readFileSync(out, "utf8").replace(/^(\s*heading_face:\s*)"[^"]*"/m, `$1"${an.見出しの書体}"`);
    fs.writeFileSync(out, t);
  }
  if (top.見せ方 === "話す用" || top.見せ方 === "報告用") {
    const tmp = path.join(dir, "設定-読ませる用.yaml");
    fs.renameSync(out, tmp);
    execFileSync("node", [path.join(ROOT, "tools", "見せ方を当てる.js"), tmp, top.見せ方, out], { stdio: "pipe" });
  }
  return out;
}

// 台本の見出しの字数（kit.content("…") の最初の引数）
function headings(deckText) {
  return [...deckText.matchAll(/kit\.content\(\s*(["'`])((?:\\.|(?!\1).)*)\1/g)].map((m) => m[2]);
}

async function compose(out, plans, dir) {
  const sharp = require("sharp");
  const W = 800, H = 450, gap = 16, head = 76, colW = W * 2 + gap;
  const width = colW + 2 * gap, height = plans.length * (head + H + gap) + gap;
  const esc = (t) => String(t).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
  const layers = [];
  for (let i = 0; i < plans.length; i++) {
    const p = plans[i], top = gap + i * (head + H + gap);
    const title = `案${i + 1}${i === 0 ? "（おまかせ）" : ""}：${p.名前}　${p.デザイン}×${p.色 || "会社の色"}${p.見出しの書体 ? `・見出し ${p.見出しの書体}` : ""}`;
    layers.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${colW}" height="${head}"><text x="0" y="32" font-size="28" font-weight="bold" fill="#FFFFFF">${esc(title)}</text><text x="0" y="64" font-size="22" fill="#E0E0E0">向く場：${esc(p.向く場 || "")}</text></svg>`), left: gap, top });
    for (let k = 0; k < 2; k++) {
      const f = path.join(dir, `案${i + 1}`, `ページ-${k + 1}.png`);
      const alt = path.join(dir, `案${i + 1}`, `ページ-0${k + 1}.png`);
      const src = fs.existsSync(f) ? f : alt;
      if (!fs.existsSync(src)) continue;
      layers.push({ input: await sharp(src).resize(W, H).png().toBuffer(), left: gap + k * (W + gap), top: top + head });
    }
  }
  await sharp({ create: { width, height, channels: 3, background: "#555555" } }).composite(layers).png().toFile(out);
}

async function main() {
  // --settings：画像を作らず、案ごとの設定（<出力>/案<N>/設定.yaml）だけを作る（おまかせで1案目のまま作る時・「2案目で作り直して」の時）
  if (process.argv[2] === "--settings") {
    const [planFile, outDir] = process.argv.slice(3);
    const top = yaml.load(fs.readFileSync(planFile, "utf8")) || {};
    (top.案 || []).forEach((p, i) => console.log(`案${i + 1}（${p.デザイン}×${p.色 || "会社の色"}）：${settingsFor(p, top, path.join(outDir, `案${i + 1}`))}`));
    return;
  }
  const [deck, planFile, outDir] = process.argv.slice(2);
  if (!deck || !planFile || !outDir) { console.error("使い方：node tools/案を並べる.js <案.js> <案.yaml> <出力のフォルダ>\n　　　　node tools/案を並べる.js --settings <案.yaml> <出力のフォルダ>"); process.exit(1); }
  const top = yaml.load(fs.readFileSync(planFile, "utf8")) || {};
  const plans = top.案 || [];
  const warns = [];
  if (plans.length !== 3) warns.push(`案が${plans.length}つ（3つにする）`);
  const ds = plans.map((p) => p.デザイン);
  if (new Set(ds).size !== ds.length) warns.push(`同じデザインの案がある（${ds.join("・")}。手触りの違う3つにする）`);
  if (!top.話の型) warns.push("案.yaml に話の型が無い（3案とも同じ型を書く）");
  for (const h of headings(fs.readFileSync(deck, "utf8"))) if ([...h].length > HEAD_MAX) warns.push(`見出しが${HEAD_MAX}字を超える（${[...h].length}字）：${h}（3つのデザインのどれでも1行に収めるため）`);
  fs.mkdirSync(outDir, { recursive: true });
  for (let i = 0; i < plans.length; i++) {
    const dir = path.join(outDir, `案${i + 1}`);
    const cfg = settingsFor(plans[i], top, dir);
    let log = "";
    try { log = execFileSync(path.join(ROOT, "tools", "作って見る.sh"), [cfg, dir, path.resolve(deck)], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }); }
    catch (e) { log = String(e.stdout || "") + String(e.stderr || ""); }
    for (const l of log.split("\n")) if (l.startsWith("注意：") && !l.includes("注意が")) warns.push(`案${i + 1}（${plans[i].デザイン}）：${l.slice(3)}`);
  }
  await compose(path.join(outDir, "案.png"), plans, outDir);
  console.log(`できた：${path.join(outDir, "案.png")}（案ごとの設定は ${outDir}/案<N>/設定.yaml）`);
  warns.forEach((w) => console.log("注意：" + w));
  process.exit(warns.length ? 2 : 0);
}

module.exports = { headings, HEAD_MAX };
if (require.main === module) main().catch((e) => { console.error(e.message); process.exit(1); });
