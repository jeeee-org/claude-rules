// 表紙の形（cover の style）の見本。5つの形を、横線のある形とない形で1枚ずつ（10枚）。題材は架空
// 実行：NODE_PATH=<node_modules> node 例/表紙の例.js 出力.pptx [設定.yaml]
const path = require("path");
const OUT = process.argv[2] || "covers.pptx";
const kit = require(path.join(__dirname, "..", "スライドの部品.js"))(process.argv[3] || path.join(__dirname, "..", "スライドの設定.yaml"));
(async () => {
  kit.cover("ヘルプデスクの上期の振り返り", "2026年4〜9月｜情報システム部\n数字はすべて架空", { line: true, style: "dark" });
  kit.cover("ヘルプデスクの上期の振り返り", "2026年4〜9月｜情報システム部\n数字はすべて架空", { line: false, style: "dark" });
  kit.cover("経費精算の決まりが\n11月から変わります", "全社員向けのお知らせ｜経理部\n数字はすべて架空", { line: true, style: "light" });
  kit.cover("経費精算の決まりが\n11月から変わります", "全社員向けのお知らせ｜経理部\n数字はすべて架空", { line: false, style: "light" });
  kit.cover("自動応答の仕組みは\nB案で進めたい", "情報システム部からの提案｜2026年10月\n数字はすべて架空", { line: true, style: "split" });
  kit.cover("自動応答の仕組みは\nB案で進めたい", "情報システム部からの提案｜2026年10月\n数字はすべて架空", { line: false, style: "split" });
  kit.cover("問い合わせの集計から見えた\n下期の3つの課題", "上期の問い合わせ 21,400件の分析｜情報システム部\n数字はすべて架空", { line: true, style: "half" });
  kit.cover("問い合わせの集計から見えた\n下期の3つの課題", "上期の問い合わせ 21,400件の分析｜情報システム部\n数字はすべて架空", { line: false, style: "half" });
  kit.cover("問い合わせは\n上期に2割減った", "ヘルプデスクの上期の報告｜2026年10月\n数字はすべて架空", { line: true, style: "figure", figure: { label: "問い合わせの件数（前期比）", value: "−21%", sub: "月 4,200件 → 3,300件" } });
  kit.cover("問い合わせは\n上期に2割減った", "ヘルプデスクの上期の報告｜2026年10月\n数字はすべて架空", { line: false, style: "figure", figure: { label: "問い合わせの件数（前期比）", value: "−21%", sub: "月 4,200件 → 3,300件" } });
  await kit.finish(OUT);
  console.log("wrote", OUT);
})();
