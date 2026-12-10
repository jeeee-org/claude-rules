// デザインの設定に、色の組（`色/*.yaml`）を当てる。デザイン（書体・形・帯）と色を別々に選べるようにするため。
// 実行：node tools/色を当てる.js <デザイン.yaml> <色の組.yaml> <出力.yaml>
// 色の組が持つ色（colors の下の名前、区分の色、ヒートマップの段）だけを置き換え、ほかの値とコメントはデザインのまま残す。
// 色の組に無い名前（良い・注意・悪い・灰など）は、デザインの値がそのまま残る。濃い地のデザインには、地色を暗く作り直して当てる（forDesign）。
const fs = require("fs");
const yaml = require("js-yaml");

const q = (v) => `"${v}"`;

// デザインの設定の文を書き換える（コメントと並びを残す）。pal は色の組の colors
function apply(text, pal) {
  const out = [];
  let inColors = false, skip = null;
  for (const ln of text.split("\n")) {
    if (/^colors:/.test(ln)) { inColors = true; out.push(ln); continue; }
    if (inColors && /^\S/.test(ln) && !/^\s*#/.test(ln)) inColors = false;
    if (!inColors) { out.push(ln); continue; }
    // 区分の色・ヒートマップの段の中の行は、組の値で書き直したので捨てる
    if (skip) {
      if (/^    - /.test(ln)) continue;
      skip = null;
    }
    const block = ln.match(/^  (categories|heatmap_steps):(.*)$/);
    if (block && pal[block[1]]) {
      out.push(ln);
      if (block[1] === "categories") pal.categories.forEach((x) => out.push(`    - { color: ${q(x.color)}, pale: ${q(x.pale)} }`));
      else pal.heatmap_steps.forEach(([t, v]) => out.push(`    - [${t}, ${q(v)}]`));
      skip = block[1];
      continue;
    }
    const m = ln.match(/^  (\w+):\s*"([0-9A-Fa-f]{6})"(.*)$/);
    if (m && typeof pal[m[1]] === "string") { out.push(`  ${m[1]}: ${q(pal[m[1]])}${m[3]}`); continue; }
    const ms = ln.match(/^  (\w+):\s*\[[^\]]*\](.*)$/);
    if (ms && Array.isArray(pal[ms[1]])) { out.push(`  ${ms[1]}: [${pal[ms[1]].map(q).join(", ")}]${ms[2]}`); continue; }
    if (/^  heatmap_white_from:/.test(ln) && pal.heatmap_white_from != null) { out.push(ln.replace(/:\s*\d+/, `: ${pal.heatmap_white_from}`)); continue; }
    out.push(ln);
  }
  return out.join("\n");
}

// 濃い地のデザイン（colors.page が暗い）に当てる時は、色の組の明るい地色をそのまま使うと字が読めない。
// 地色・紺・ヒートマップを、地の色の側へ寄せて作り直す（強調・区分の色そのものは組のまま）
const toRgb = (h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (h, w, t) => { const a = toRgb(h), b = toRgb(w); return a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, "0")).join("").toUpperCase(); };
const lin = (x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
const rl = (h) => { const [r, g, b] = toRgb(h).map((x) => lin(x / 255)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [x, y] = [rl(a), rl(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const lum = (h) => { const [r, g, b] = toRgb(h).map((x) => x / 255); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
function forDesign(designColors, pal) {
  const page = designColors.page;
  if (!page || lum(page) > 0.3) return pal;
  const out = { ...pal };
  // 強調の色は、濃い地色の上の字として読めるまで明るくする（白い字を載せる丸も読める範囲で）
  const lift = (col) => {
    for (let t = 0; t <= 0.5; t += 0.05) {
      const x = mix(col, "FFFFFF", t);
      if (contrast(x, mix(x, page, 0.78)) >= 3.2 && contrast(x, page) >= 3.2) return x;
    }
    return mix(col, "FFFFFF", 0.5);
  };
  out.accent = lift(pal.accent);
  out.accent_pale = mix(out.accent, page, 0.78);
  out.base = mix(pal.accent, page, 0.55);
  out.on_dark_sub = mix(out.accent, "FFFFFF", 0.7);
  out.accent_light = mix(out.accent, "FFFFFF", 0.35);
  out.categories = pal.categories.map((x) => { const col = lift(x.color); return { color: col, pale: mix(col, page, 0.78) }; });
  out.heatmap_steps = pal.heatmap_steps.map(([t], i, all) => [t, mix(out.accent, page, 0.9 - (0.9 * i) / (all.length - 1))]);
  out.heatmap_white_from = 0;
  return out;
}

if (require.main === module) {
  const [design, palFile, outFile] = process.argv.slice(2);
  if (!design || !palFile || !outFile) {
    console.error("使い方：node tools/色を当てる.js <デザイン.yaml> <色の組.yaml> <出力.yaml>");
    process.exit(1);
  }
  const pal = yaml.load(fs.readFileSync(palFile, "utf8"));
  const text = fs.readFileSync(design, "utf8");
  fs.writeFileSync(outFile, apply(text, forDesign(yaml.load(text).colors, pal.colors)));
  console.log(`${design} に色の組「${pal.name}」を当てた → ${outFile}`);
}
module.exports = { apply, forDesign };
