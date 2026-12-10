// 設定のファイル（スライドの設定.yaml）の検査。直した後、資料を作る前に流す。
// 実行：NODE_PATH=<node_modules> node tools/設定の検査.js [設定.yaml]
// 誤り（作れない・決まりを破る）があれば終了コード1。注意（見づらくなるかも）は表示だけ。
const fs = require("fs");
const path = require("path");

const HEX6 = /^[0-9A-Fa-f]{6}$/;
const COLOR_KEYS = ["base", "accent", "accent_light", "accent_pale", "text", "sub", "on_dark_sub", "muted", "pale", "line", "good", "good_pale", "caution", "caution_pale", "bad", "bad_pale"];
const SIZE_KEYS = ["cover_title", "cover_sub", "section_number", "section_title", "heading", "lead", "card_head", "body", "note", "big_number", "part_label"];

// 色の明るさの比（WCAG）。文字は4.5以上、大きな字・丸の中の数字は3以上を目安にする
function luminance(hex) {
  const v = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
}
function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

function check(cfg, { iconExists } = {}) {
  const errors = [], warnings = [];
  const need = (cond, msg) => { if (!cond) errors.push(msg); };
  const c = cfg?.colors || {}, S = cfg?.sizes || {};

  need(cfg?.page?.width > 0 && cfg?.page?.height > 0, "page.width・page.heightが無い");
  need(typeof cfg?.font?.face === "string" && cfg.font.face.length > 0, "font.faceが無い");

  for (const k of COLOR_KEYS) {
    if (!(k in c)) errors.push(`colors.${k}が無い`);
    else if (!HEX6.test(String(c[k]))) errors.push(`colors.${k}が6桁の16進でない：${c[k]}（#は付けない）`);
  }
  if (!Array.isArray(c.muted_steps) || c.muted_steps.length < 2) errors.push("colors.muted_stepsは2色以上の並び");
  else c.muted_steps.forEach((v, i) => { if (!HEX6.test(String(v))) errors.push(`colors.muted_steps[${i}]が6桁の16進でない：${v}`); });
  if (!Array.isArray(c.categories) || c.categories.length < 1) errors.push("colors.categoriesが無い");
  else {
    if (c.categories.length > 4) warnings.push(`区分の色が${c.categories.length}つ（決まりは3〜4まで）`);
    // 区分の色が良い・注意・悪いの色と同じだと、区分（案C）が「良い」「悪い」に読まれる（14版で案Cを緑に塗り、良い案と取られた）
    c.categories.forEach((x, i) => {
      for (const k of ["good", "caution", "bad"]) if (HEX6.test(String(x?.color)) && HEX6.test(String(c[k])) && x.color.toUpperCase() === String(c[k]).toUpperCase()) warnings.push(`区分の色の${i + 1}番目が${k}の色と同じ（${x.color}）。区分が良い・注意・悪いに読まれる`);
    });
    c.categories.forEach((x, i) => {
      if (!HEX6.test(String(x?.color)) || !HEX6.test(String(x?.pale))) errors.push(`colors.categories[${i}]のcolor・paleが6桁の16進でない`);
    });
  }
  if (!Array.isArray(c.heatmap_steps) || c.heatmap_steps.length < 2) errors.push("colors.heatmap_stepsは2段以上");
  else {
    c.heatmap_steps.forEach(([t, v], i) => {
      if (typeof t !== "number") errors.push(`colors.heatmap_steps[${i}]の下限が数でない`);
      if (!HEX6.test(String(v))) errors.push(`colors.heatmap_steps[${i}]の色が6桁の16進でない：${v}`);
      if (i > 0 && t <= c.heatmap_steps[i - 1][0]) errors.push("colors.heatmap_stepsの下限は小さい順に");
    });
    if (c.heatmap_steps.length > 5) warnings.push("ヒートマップの段が5つを超える（決まりは5つまで）");
  }

  for (const k of SIZE_KEYS) if (typeof S[k] !== "number") errors.push(`sizes.${k}が数でない`);
  // カード・表の形（無ければ既定：fill・0・fill）
  const SH = cfg?.shape || {};
  if (SH.card !== undefined && !["fill", "line", "bar"].includes(SH.card)) errors.push(`shape.cardは fill・line・bar のどれか：${SH.card}`);
  if (SH.shadow !== undefined && typeof SH.shadow !== "boolean") errors.push(`shape.shadowは true か false：${SH.shadow}`);
  if (SH.radius !== undefined && !(typeof SH.radius === "number" && SH.radius >= 0 && SH.radius <= 0.3)) errors.push(`shape.radiusは0〜0.3の数（インチ）：${SH.radius}`);
  if (SH.table_head !== undefined && !["fill", "light", "pale", "none"].includes(SH.table_head)) errors.push(`shape.table_headは fill・light・pale・none のどれか：${SH.table_head}`);
  if (cfg?.table?.highlight !== undefined && !["fill", "text"].includes(cfg.table.highlight)) errors.push(`table.highlightは fill・text のどちらか：${cfg.table.highlight}`);
  if (SH.card_head_style !== undefined && !["plain", "band", "rule", "top"].includes(SH.card_head_style)) errors.push(`shape.card_head_styleは plain・band・rule・top のどれか：${SH.card_head_style}`);
  if (SH.callout !== undefined && !["panel", "solid"].includes(SH.callout)) errors.push(`shape.calloutは panel・solid のどちらか：${SH.callout}`);
  if (cfg?.table?.first_col !== undefined && !["bold", "shade"].includes(cfg.table.first_col)) errors.push(`table.first_colは bold か shade：${cfg.table.first_col}`);
  if (cfg?.header?.style !== undefined && !["band", "plain", "bar", "underline", "rule"].includes(cfg.header.style)) errors.push(`header.styleは band・plain・bar・underline・rule のどれか：${cfg.header.style}`);
  if (SH.tone_fill !== undefined && !["tone", "pale", "none"].includes(SH.tone_fill)) errors.push(`shape.tone_fillは tone・pale・none のどれか：${SH.tone_fill}`);
  if (SH.gap !== undefined && !(typeof SH.gap === "number" && SH.gap >= 0.1 && SH.gap <= 0.8)) errors.push(`shape.gapは0.1〜0.8の数（インチ）：${SH.gap}`);
  if (cfg?.header?.rule_at !== undefined && !["heading", "lead"].includes(cfg.header.rule_at)) errors.push(`header.rule_atは heading・lead のどちらか：${cfg.header.rule_at}`);
  if (cfg?.header?.page_number !== undefined && !["number", "of_total"].includes(cfg.header.page_number)) errors.push(`header.page_numberは number・of_total のどちらか：${cfg.header.page_number}`);
  if (cfg?.header?.cover_band !== undefined && typeof cfg.header.cover_band !== "boolean") errors.push(`header.cover_bandは true・false：${cfg.header.cover_band}`);
  if (cfg?.header?.rule_color !== undefined && !["accent", "line"].includes(cfg.header.rule_color)) errors.push(`header.rule_colorは accent・line のどちらか：${cfg.header.rule_color}`);
  if (cfg?.header?.number !== undefined && !["none", "part", "page"].includes(cfg.header.number)) errors.push(`header.numberは none・part・page のどれか：${cfg.header.number}`);
  if (cfg?.table?.style !== undefined && !["grid", "lines", "zebra", "minimal"].includes(cfg.table.style)) errors.push(`table.styleは grid・lines・zebra・minimal のどれか：${cfg.table.style}`);
  if (cfg?.chart?.muted !== undefined && !["grey", "tint"].includes(cfg.chart.muted)) errors.push(`chart.mutedは grey か tint：${cfg.chart.muted}`);
  if (cfg?.chart?.axis_line !== undefined && typeof cfg.chart.axis_line !== "boolean") errors.push(`chart.axis_lineは true か false：${cfg.chart.axis_line}`);
  if (cfg?.header?.cover_style !== undefined && !["dark", "light", "split", "half"].includes(cfg.header.cover_style)) errors.push(`header.cover_styleは dark・light・split・half のどれか：${cfg.header.cover_style}`);
  for (const k of ["page", "heading"]) if (c[k] !== undefined && !HEX6.test(String(c[k]))) errors.push(`colors.${k}が6桁の16進でない：${c[k]}（#は付けない）`);
  if (S.note < 10) errors.push(`sizes.noteが${S.note}pt（10ptより小さい字は使わない）`);
  if (S.part_label < 10) errors.push(`sizes.part_labelが${S.part_label}pt（10ptより小さい字は使わない）`);
  if (S.body < S.note) errors.push("sizes.bodyがsizes.noteより小さい");
  if (S.heading > S.cover_title) warnings.push("見出し（heading）が表紙の題（cover_title）より大きい");

  // 見出しの字数：帯の幅（ページの幅−左右の余白−右の余白0.4）に、全角1字＝文字の大きさとして入る数
  if (cfg?.page && S.heading) {
    const fit = Math.floor(((cfg.page.width - cfg.page.margin - 0.4) * 72) / S.heading);
    if (cfg.heading_max_chars > fit) errors.push(`heading_max_charsが${cfg.heading_max_chars}字だが、${S.heading}ptの見出しは帯に${fit}字までしか入らない`);
  }
  // 表紙の題の1行の字数：題の枠の幅（ページの幅−1.6）に入る数
  if (cfg?.page && S.cover_title) {
    if (typeof cfg.cover_title_max_chars !== "number") errors.push("cover_title_max_charsが無い");
    else {
      // split は左の3割を紺にして、題は右の側（左の端は幅の3割＋0.6）
      const left = cfg?.header?.cover_style === "split" ? cfg.page.width * 0.3 + 0.6 : 0.8;
      const fit = Math.floor(((cfg.page.width - left - 0.8) * 72) / S.cover_title);
      if (cfg.cover_title_max_chars > fit) errors.push(`cover_title_max_charsが${cfg.cover_title_max_chars}字だが、${S.cover_title}ptの表紙の題は1行に${fit}字までしか入らない`);
    }
  }

  // 見やすさ（色を変えた時に崩れやすい所）
  // 地の色（page）と見出しの字（heading）は、無ければ白と紺
  const PG = c.page || "FFFFFF", HD = c.heading || c.base;
  const pairs = HEX6.test(c.text) && HEX6.test(c.base) && HEX6.test(c.accent) ? [
    [c.text, PG, 4.5, "本文の字（text）と地の色"],
    [HD, PG, 4.5, "見出しの字（heading）と地の色"],
    [c.text, c.pale, 4.5, "本文の字（text）とカードの地（pale）"],
    ["FFFFFF", c.base, 4.5, "見出しの帯（base）と白の字"],
    ["FFFFFF", c.accent, 3, "強調の丸・中扉の番号（accent）と白の字"],
    [c.sub, PG, 3, "脚注の字（sub）と地の色"],
    [c.on_dark_sub, c.base, 3, "表紙の副題（on_dark_sub）と紺の地（base）"],
    [c.accent, c.accent_pale, 3, "強調の字（accent）と強調の地色（accent_pale）"],
  ] : [];
  for (const [fg, bg, min, what] of pairs) {
    if (!HEX6.test(String(fg)) || !HEX6.test(String(bg))) continue;
    const r = contrast(fg, bg);
    if (r < min) warnings.push(`${what}の明るさの比が${r.toFixed(1)}（目安${min}以上）。読みにくい`);
  }

  // アイコン
  const icons = cfg?.icons || {};
  if (Object.keys(icons).length === 0) errors.push("iconsが無い");
  for (const [k, v] of Object.entries(icons)) {
    if (!v?.icon || !/^(md|fa)\/\w+$/.test(v.icon)) errors.push(`icons.${k}.iconは「md/名前」か「fa/名前」：${v?.icon}`);
    else if (iconExists && !iconExists(v.icon)) errors.push(`icons.${k}.iconが見つからない：${v.icon}`);
    if (!(v?.color in c) || !HEX6.test(String(c[v?.color]))) errors.push(`icons.${k}.colorは色の役目の名前（base・accent・good など）：${v?.color}`);
    if (!v?.name) errors.push(`icons.${k}.nameが無い`);
  }
  const seen = new Map();
  for (const [k, v] of Object.entries(icons)) {
    if (seen.has(v?.icon)) warnings.push(`icons.${seen.get(v.icon)}と${k}が同じアイコン（意味ごとに1つの決まり）`);
    else seen.set(v?.icon, k);
  }
  if (!(cfg?.icon_rules?.max_per_slide >= 1)) errors.push("icon_rules.max_per_slideが無い");
  if (!(cfg?.layout_rules?.toc_and_sections?.min_chapters >= 1)) errors.push("layout_rules.toc_and_sections.min_chaptersが無い");

  return { errors, warnings };
}

function iconExistsFromReactIcons(name) {
  const [set, nm] = name.split("/");
  try { return !!require(`react-icons/${set}`)[nm]; } catch { return false; }
}

module.exports = { check, contrast };

if (require.main === module) {
  const yaml = require("js-yaml");
  const file = process.argv[2] || path.join(__dirname, "..", "スライドの設定.yaml");
  let cfg;
  try { cfg = yaml.load(fs.readFileSync(file, "utf8")); } catch (e) { console.error("誤り：設定のファイルを読めない：" + e.message); process.exit(1); }
  const { errors, warnings } = check(cfg, { iconExists: iconExistsFromReactIcons });
  warnings.forEach((w) => console.log("注意：" + w));
  errors.forEach((e) => console.log("誤り：" + e));
  console.log(errors.length ? `誤り${errors.length}件・注意${warnings.length}件` : `通った（注意${warnings.length}件）`);
  process.exit(errors.length ? 1 : 0);
}
