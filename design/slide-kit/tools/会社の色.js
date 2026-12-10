// 会社の色（コーポレートカラー）1つから、設定のファイルの色を作り直す。
// 実行：node tools/会社の色.js <元の設定.yaml> <会社の色（6桁の16進）> <出力.yaml> [--base 6桁の16進]
// 作り直す色：強調（accent・accent_light・accent_pale）、紺（base。--base を渡さなければ会社の色と同じ色相の暗い色）、
//   紺の地の上の副題（on_dark_sub）、ヒートマップの5段、区分の色の1番目。ほかの色（良い・注意・悪い・灰）と、コメントはそのまま。
// 会社の色が明るく、白い地の上の字として読みにくい時（明るさの比3.6未満。強調の地色の上でも3以上になるように）は、同じ色相のまま暗くして強調に使い、
//   元の色は accent_light（グラフの見込み・積み上げの2番目）に回す。何をどう変えたかを標準出力に書く。
const fs = require("fs");

const HEX6 = /^[0-9A-Fa-f]{6}$/;
const toRgb = (h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
const toHex = (rgb) => rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("").toUpperCase();
const mix = (h, w, t) => { const a = toRgb(h), b = toRgb(w); return toHex(a.map((v, i) => v + (b[i] - v) * t)); }; // t＝wへ寄せる割合
function toHsl(h) {
  const [r, g, b] = toRgb(h).map((v) => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  const hh = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [hh / 6, s, l];
}
function fromHsl([h, s, l]) {
  if (s === 0) return toHex([l * 255, l * 255, l * 255]);
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = (t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  return toHex([f(h + 1 / 3), f(h), f(h - 1 / 3)].map((v) => v * 255));
}
function luminance(hex) {
  const v = toRgb(hex).map((x) => x / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
}
const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
// 同じ色相のまま、白との明るさの比が min 以上になるまで暗くする
function darkenTo(hex, min) {
  let [h, s, l] = toHsl(hex);
  while (contrast(fromHsl([h, s, l]), "FFFFFF") < min && l > 0.05) l -= 0.01;
  return fromHsl([h, s, l]);
}

function palette(company, baseArg) {
  const notes = [];
  let accent = company.toUpperCase(), light = mix(accent, "FFFFFF", 0.45);
  if (contrast(accent, "FFFFFF") < 3.6) {
    light = accent;
    accent = darkenTo(company, 3.6);
    notes.push(`会社の色 ${company} は白い地の上の字には明るい（明るさの比 ${contrast(company, "FFFFFF").toFixed(1)}）。強調は同じ色相で暗くした ${accent}、元の色はグラフの見込み（accent_light）に使う`);
  }
  const [h, s] = toHsl(accent);
  const base = baseArg ? baseArg.toUpperCase() : fromHsl([h, Math.min(s, 0.55), 0.2]);
  const steps = [mix(accent, "FFFFFF", 0.95), mix(accent, "FFFFFF", 0.8), mix(accent, "FFFFFF", 0.6), mix(accent, "FFFFFF", 0.2), darkenTo(accent, 5.5)];
  return {
    notes,
    colors: { base, accent, accent_light: light, accent_pale: mix(accent, "FFFFFF", 0.9), on_dark_sub: mix(base, "FFFFFF", 0.78) },
    steps,
  };
}

// 設定のファイルの行を書き換える（コメントと並びを残す）
function rewrite(text, p) {
  const lines = text.split("\n");
  let inColors = false, inHeat = false, catDone = false, heatI = 0;
  return lines.map((ln) => {
    if (/^colors:/.test(ln)) { inColors = true; return ln; }
    if (inColors && /^\S/.test(ln)) inColors = false;
    if (!inColors) return ln;
    const m = ln.match(/^  (\w+):\s*"([0-9A-Fa-f]{6})"(.*)$/);
    if (m && m[1] in p.colors) return `  ${m[1]}: "${p.colors[m[1]]}"${m[3]}`;
    if (/^  heatmap_steps:/.test(ln)) { inHeat = true; return ln; }
    if (inHeat) {
      const hm = ln.match(/^    - \[(\d+), "([0-9A-Fa-f]{6})"\]/);
      if (hm) return `    - [${hm[1]}, "${p.steps[Math.min(heatI++, p.steps.length - 1)]}"]`;
      inHeat = false;
    }
    const cm = ln.match(/^    - \{ color: "([0-9A-Fa-f]{6})", pale: "([0-9A-Fa-f]{6})" \}(.*)$/);
    if (cm && !catDone) { catDone = true; return `    - { color: "${p.colors.accent}", pale: "${p.colors.accent_pale}" }${cm[3]}`; }
    return ln;
  }).join("\n");
}

if (require.main === module) {
  const [src, company, out, ...rest] = process.argv.slice(2);
  const bi = rest.indexOf("--base"), baseArg = bi >= 0 ? rest[bi + 1] : null;
  if (!src || !company || !out || !HEX6.test(company) || (baseArg && !HEX6.test(baseArg))) {
    console.error("使い方：node tools/会社の色.js <元の設定.yaml> <会社の色（6桁の16進、#なし）> <出力.yaml> [--base 6桁の16進]");
    process.exit(1);
  }
  const p = palette(company, baseArg);
  fs.writeFileSync(out, rewrite(fs.readFileSync(src, "utf8"), p));
  p.notes.forEach((n) => console.log("参考：" + n));
  console.log(`紺 ${p.colors.base}・強調 ${p.colors.accent}・薄い強調 ${p.colors.accent_light}・強調の地色 ${p.colors.accent_pale}・ヒートマップ ${p.steps.join(" ")}`);
}
module.exports = { palette, rewrite, contrast };
