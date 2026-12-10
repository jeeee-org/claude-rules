// 設定（デザインか、色を当てた設定）に見せ方を当てる。話す用は字を一段大きくし、話す用の数の決まり（talk_rules）を足す。
// 報告用（11/27）は字の大きさとグラフの強調しない色を替え、報告用の決まり（report_rules）を足す。
// 実行：node tools/見せ方を当てる.js <設定.yaml> <話す用|報告用|読ませる用> <出力.yaml>
// 読ませる用は今の作り方なので、設定をそのまま写す。値は 見せ方/<名前>.yaml が持つ（デザインの中に talk: の段があれば、そちらを先に使う）。
// 設定の文の sizes の行と heading_max_chars の行の数だけを置き換え、コメントと並びは残す（色を当てる.js と同じ形）。
const fs = require("fs");
const path = require("path");
const yaml = require("js-yaml");

const ROOT = path.join(__dirname, "..");
const MODES = ["話す用", "報告用", "読ませる用"];

function apply(text, preset) {
  const out = [];
  let inSizes = false, inChart = false;
  for (const ln of text.split("\n")) {
    if (/^sizes:/.test(ln)) { inSizes = true; out.push(ln); continue; }
    if (/^chart:/.test(ln)) { inChart = true; out.push(ln); continue; }
    if ((inSizes || inChart) && /^\S/.test(ln) && !/^\s*#/.test(ln)) inSizes = inChart = false;
    const m = inSizes && ln.match(/^  (\w+):\s*(\d+(?:\.\d+)?)(.*)$/);
    if (m && preset.sizes && preset.sizes[m[1]] != null) { out.push(`  ${m[1]}: ${preset.sizes[m[1]]}${m[3]}`); continue; }
    // グラフの値（報告用の muted など）。値の後ろのコメントは残す
    const g = inChart && preset.chart && ln.match(/^  (\w+):\s*([^#\s]+)(.*)$/);
    if (g && preset.chart[g[1]] != null) { out.push(`  ${g[1]}: ${preset.chart[g[1]]}${g[3]}`); continue; }
    const h = ln.match(/^heading_max_chars:\s*\d+(.*)$/);
    if (h && preset.heading_max_chars != null) { out.push(`heading_max_chars: ${preset.heading_max_chars}${h[1]}`); continue; }
    out.push(ln);
  }
  if (preset.report_rules) {
    out.push("", "# ── 見せ方：報告用（tools/見せ方を当てる.js が足した。部品が報告用の形と注意を出す）", "report_rules:");
    for (const [k, v] of Object.entries(preset.report_rules)) out.push(`  ${k}: ${Array.isArray(v) ? `[${v.join(", ")}]` : v}`);
    return out.join("\n") + "\n";
  }
  const rules = preset.talk_rules || {};
  out.push("", "# ── 見せ方：話す用（tools/見せ方を当てる.js が足した。部品が話す用の数の注意を出す）", "talk_rules:");
  for (const [k, v] of Object.entries(rules)) out.push(`  ${k}: ${v}`);
  return out.join("\n") + "\n";
}

function presetFor(text, mode) {
  const own = (yaml.load(text) || {})[mode === "報告用" ? "report" : "talk"];   // デザインが自分の話す用・報告用の値を持つ時
  if (own) return own;
  return yaml.load(fs.readFileSync(path.join(ROOT, "見せ方", `${mode}.yaml`), "utf8"));
}

if (require.main === module) {
  const [src, mode, dst] = process.argv.slice(2);
  if (!src || !MODES.includes(mode) || !dst) {
    console.error(`使い方：node tools/見せ方を当てる.js <設定.yaml> <${MODES.join("|")}> <出力.yaml>`);
    process.exit(1);
  }
  const text = fs.readFileSync(src, "utf8");
  if (/^(talk|report)_rules:/m.test(text)) { console.error("もう見せ方を当てた設定です（元のデザインか、色を当てた設定に当てる）"); process.exit(1); }
  fs.writeFileSync(dst, mode === "読ませる用" ? text : apply(text, presetFor(text, mode)));
  console.log(`見せ方「${mode}」を当てた：${dst}`);
}
module.exports = { apply, presetFor };
