// スライドの部品：見た目の値は「スライドの設定.yaml」から読み、ここには形だけを持つ。
// 色や大きさを変える時は、このファイルでなく設定のファイルを直す。
// 使い方：
//   const kit = require("./スライドの部品.js")("スライドの設定.yaml");
//   const s = kit.content("見出しの文");  kit.card(s, {...});  await kit.finish("out.pptx");
// 要るもの（NODE_PATHで渡す）：pptxgenjs・js-yaml・react・react-dom・react-icons・sharp
const fs = require("fs");
const path = require("path");
const yaml = require("js-yaml");
const pptxgen = require("pptxgenjs");
const React = require("react");
const ReactDOMServer = require("react-dom/server");
const sharp = require("sharp");
const iconSets = { md: require("react-icons/md"), fa: require("react-icons/fa") };
// テーマの色をPPTXの中にも書く道具（pptxスキルのapply_theme.js）。PPTX_SKILL_DIRで場所を渡す。無ければ黙って書かない（見た目は同じ）
let applyTheme = null;
if (process.env.PPTX_SKILL_DIR) {
  try { ({ applyTheme } = require(path.join(process.env.PPTX_SKILL_DIR, "scripts", "apply_theme.js"))); } catch (e) { /* 無い版のpptxスキルもある */ }
}

module.exports = function load(settingsPath) {
  const cfg = yaml.load(fs.readFileSync(path.resolve(settingsPath), "utf8"));
  const c = cfg.colors, S = cfg.sizes, P = cfg.page, H = cfg.header;
  // 地の色（page：本文のページの地、既定は白）と見出しの字の色（heading：既定は紺）。濃い地のデザインで替える
  const PG = c.page || "FFFFFF", HD = c.heading || c.base;
  // 地が濃いか（明るさ0.35未満）。濃い地では、紺など地に沈む色を別の色に替える所がある（12/10）
  const DARK_PAGE = (([r, g, b]) => 0.299 * r + 0.587 * g + 0.114 * b)([0, 2, 4].map((i) => parseInt(PG.slice(i, i + 2), 16) / 255)) < 0.35;
  // 見せ方「話す用」の数の決まり（tools/見せ方を当てる.js が足す）。無ければ今のまま（読ませる用）
  const TR = cfg.talk_rules || null;
  // 見せ方「報告用」の決まり（tools/見せ方を当てる.js が足す。11/27）。無ければ今のまま
  const RR = cfg.report_rules || null;
  const nLines = (b) => (Array.isArray(b) ? b.length : b ? String(b).split("\n").length : 0);
  const talkWarn = (what, items, label) => {
    if (!TR) return;
    if (items.length > TR.max_cards) warn.push(`話す用なのに${what}が${items.length}つ（${TR.max_cards}つまで。ページを分ける）：${label}`);
    items.forEach((it) => { if (nLines(it.body) > TR.max_bullets) warn.push(`話す用なのに「${String(it.head || "").slice(0, 12)}」の行が${nLines(it.body)}つ（${TR.max_bullets}つまで。詰めずにページを分ける）：${label}`); });
  };
  const W = P.width, M = P.margin, CW = W - 2 * M;

  // 役目の名前の色（台本の中ではこの名前で呼ぶ）
  const HEX = {
    base: c.base, accent: c.accent, accentLight: c.accent_light, accentPale: c.accent_pale,
    text: c.text, sub: c.sub, onDarkSub: c.on_dark_sub, muted: c.muted, mutedSteps: c.muted_steps,
    pale: c.pale, line: c.line, good: c.good, goodPale: c.good_pale, caution: c.caution, cautionPale: c.caution_pale,
    bad: c.bad, badPale: c.bad_pale, categories: c.categories, white: "FFFFFF",
  };
  const THEME = {
    name: "SlideKit", headFontFace: cfg.font.heading_face || cfg.font.face, bodyFontFace: cfg.font.face,
    colors: {
      dk1: c.text, lt1: PG, dk2: c.base, lt2: c.pale,
      accent1: c.categories[0]?.color || c.accent, accent2: c.categories[1]?.color || c.accent, accent3: c.good,
      accent4: c.caution, accent5: c.bad, accent6: c.sub, hlink: c.accent, folHlink: c.base,
    },
  };

  const HF = cfg.font.heading_face || cfg.font.face; // 見出しの書体（題・表紙・中扉・結びの文）
  const pres = new pptxgen();
  pres.layout = "LAYOUT_WIDE";
  pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
  pres.author = ""; pres.company = "";
  const C = pres.SchemeColor;
  // header.page_number: of_total＝本文のページの番号を「03 / 06」の形で（全体の枚数は finish で入れる。紙面のデザイン、12/10）
  const OF_TOTAL = H.page_number === "of_total";
  const num = { x: W - 0.83, y: P.height - 0.45, w: 0.5, h: 0.3, fontSize: S.note, align: "right" };

  // 枠（レイアウト）
  // 表紙・中扉の形（header.cover_style）：dark＝紺の全面（これまでの形）、light＝地の色に紺の題と強調の線、split＝左の3割を紺、右に題
  const CS = H.cover_style || "dark", SPLIT = W * 0.3, FIGX = W * 0.64;
  // 表紙の形は資料ごとに cover の style で選べる（既定はデザインの cover_style）。中扉はデザインの形のまま
  //   half＝上の6割を紺、題は白、副題は下の地に／figure＝左に題、右の3分の1を紺にして結論の数字を大きく
  // 表紙の上の細い紺の帯（light・figure）。header.cover_band: false で消す（紙面のデザイン、12/10）
  const TOPBAND = H.cover_band === false ? [] : [{ rect: { x: 0, y: 0, w: W, h: 0.18, fill: { color: c.base } } }];
  const coverLooks = {
  //   lines は題と副題の間の横線。表紙ごとに線のある形・ない形がある（cover の line。渡さなければ題で決まる）
    dark: { bg: c.base, title: "FFFFFF", sub: c.on_dark_sub, x: 0.8, objs: [], lines: [{ rect: { x: 0, y: H.cover_line_y, w: W, h: H.line_height, fill: { color: c.accent } } }] },
    light: { bg: PG, title: HD, sub: c.sub, x: 0.8, objs: [...TOPBAND], lines: [{ rect: { x: 0.8, y: H.cover_line_y, w: 2.4, h: H.line_height * 1.6, fill: { color: c.accent } } }] },
    split: { bg: PG, title: HD, sub: c.sub, x: SPLIT + 0.6, objs: [{ rect: { x: 0, y: 0, w: SPLIT, h: P.height, fill: { color: c.base } } }, { rect: { x: SPLIT, y: 0, w: 0.08, h: P.height, fill: { color: c.accent } } }], lines: [{ rect: { x: SPLIT + 0.6, y: H.cover_line_y, w: 1.6, h: H.line_height * 1.6, fill: { color: c.accent } } }] },
    half: { bg: PG, title: "FFFFFF", sub: c.sub, x: 0.8, objs: [{ rect: { x: 0, y: 0, w: W, h: H.cover_line_y, fill: { color: c.base } } }], lines: [{ rect: { x: 0, y: H.cover_line_y, w: W, h: H.line_height * 1.6, fill: { color: c.accent } } }] },
    figure: { bg: PG, title: HD, sub: c.sub, x: 0.8, w: FIGX - 0.8 - 0.5, objs: [...TOPBAND, { rect: { x: FIGX, y: 0, w: W - FIGX, h: P.height, fill: { color: c.base } } }], lines: [{ rect: { x: 0.8, y: H.cover_line_y, w: 2.4, h: H.line_height * 1.6, fill: { color: c.accent } } }] },
  };
  const coverLook0 = coverLooks[CS] || coverLooks.dark;
  const coverLook = { ...coverLook0, objs: [...coverLook0.objs, ...coverLook0.lines] }; // 中扉は線あり
  const coverW = (lk) => lk.w || W - lk.x - 0.8;
  for (const [name, lk] of Object.entries(coverLooks)) for (const withLine of [true, false]) pres.defineSlideMaster({
    title: (name === CS ? "TITLE" : `TITLE_${name}`) + (withLine ? "" : "_NOLINE"), background: { color: lk.bg },
    objects: [
      ...lk.objs, ...(withLine ? lk.lines : []),
      { placeholder: { options: { name: "title", type: "title", fontFace: HF, x: lk.x, y: 1.9, w: coverW(lk), h: 1.4, fontSize: S.cover_title, bold: true, color: lk.title, valign: "middle", align: "left" }, text: "" } },
      { placeholder: { options: { name: "body", type: "body", x: lk.x, y: H.cover_line_y + 0.3, w: coverW(lk), h: 1.4, fontSize: S.cover_sub, color: lk.sub, valign: "top" }, text: "" } },
    ],
  });
  // 中扉は、番号の箱（0.8〜2.2）の右に題。split は番号の箱も右の側へ寄せる
  const SNX = CS === "split" ? SPLIT + 0.6 : 0.8, STX = SNX + 1.8;
  pres.defineSlideMaster({
    title: "SECTION", background: { color: coverLook.bg },
    objects: [
      ...coverLook.objs.filter((o) => CS !== "light" || o.rect.y === 0),
      ...(CS === "light" ? [{ rect: { x: 0, y: H.cover_line_y, w: W, h: H.line_height, fill: { color: c.line } } }] : []),
      { placeholder: { options: { name: "title", type: "title", fontFace: HF, x: STX, y: 2.5, w: W - STX - 0.7, h: 1.3, fontSize: S.section_title, bold: true, color: coverLook.title, valign: "bottom", align: "left", margin: 0 }, text: "" } },
      { placeholder: { options: { name: "body", type: "body", x: STX, y: H.cover_line_y + 0.3, w: W - STX - 0.7, h: 2.0, fontSize: S.lead, color: coverLook.sub, valign: "top", margin: 0 }, text: "" } },
    ],
    slideNumber: { ...num, color: coverLook.sub },
  });
  // withLabel：帯の上の方に章の名前を小さく置く時は、見出しを少し下げる
  // header.style：band＝紺の帯に白い見出し（これまでの形）、plain＝帯なしの地に紺の見出し、bar＝plainに見出しの左の強調の縦線、
  //   underline＝plainに見出しの下の強調の短い線。どれも見出しの場所の高さは band_height で、中身の場所は変わらない
  const plain = H.style !== "band";
  // 見出しの場所の上の端からの位置（帯なしの形）。帯なしで見出しを上の端に寄せると、上の空きが狭く、見出しと下の中身の間だけが
  // 広く見え、ほかの作り方の資料と並べた時に見分けられた。帯なしは上を空け、章の名前・見出し・導入の間をそろえる
  const TOP = plain ? { label: 0.38, title: 0.76, solo: 0.45 } : { label: 0.1, title: 0.36, solo: 0.12 };
  const titleBox = (withLabel) => { const y = withLabel ? TOP.title : TOP.solo; return { y, h: H.band_height - y - (withLabel ? 0.06 : 0.1) }; };
  const headDeco = (titleX, withLabel) => H.style === "bar"
    ? [{ rect: { x: titleX - 0.2, y: titleBox(withLabel).y + 0.06, w: 0.08, h: titleBox(withLabel).h - 0.12, fill: { color: c.accent } } }]
    : H.style === "underline" ? [{ rect: { x: titleX, y: H.band_height - 0.06, w: 1.2, h: H.line_height, fill: { color: c.accent } } }]
    // rule＝見出しの下に、ページの幅いっぱいの細い罫線（罫線の色。雑誌のデザイン、11/19）
    : H.style === "rule" && H.rule_at !== "lead" ? [{ rect: { x: M, y: H.band_height - 0.05, w: CW, h: 0.012, fill: { color: H.rule_color === "accent" ? c.accent : c.line } } }] : [];
  const contentMaster = (title, titleX, withLabel = false) => pres.defineSlideMaster({
    title, background: { color: PG }, margin: [M, M, M, M],
    objects: [
      ...(plain ? headDeco(titleX, withLabel) : [
        { rect: { x: 0, y: 0, w: W, h: H.band_height, fill: { color: c.base } } },
        { rect: { x: 0, y: H.band_height, w: W, h: H.line_height, fill: { color: c.accent } } },
      ]),
      { placeholder: { options: { name: "title", type: "title", fontFace: HF, x: titleX, ...titleBox(withLabel), w: W - titleX - 0.4, fontSize: S.heading, bold: true, color: plain ? HD : "FFFFFF", valign: "middle", align: "left", margin: 0 }, text: "" } },
    ],
    ...(OF_TOTAL ? {} : { slideNumber: { ...num, color: c.sub } }),
  });
  contentMaster("CONTENT", M);
  contentMaster("CONTENT_ICON", M + 0.8); // 題の横にアイコンを置く時
  contentMaster("CONTENT_LABEL", M, true);
  pres.defineSlideMaster({ title: "CLOSING", background: { color: c.base }, objects: [{ rect: { x: 0, y: P.height - 0.25, w: W, h: H.line_height, fill: { color: c.accent } } }], slideNumber: { ...num, color: c.on_dark_sub } });
  contentMaster("CONTENT_ICON_LABEL", M + 0.8, true);

  let section = "表紙", slideNo = 0, slideTitle = "", partName = "", coverMade = false;
  const where = () => `${slideNo}枚目「${slideTitle}」`;
  const warn = [];
  // 見出しの字数：題の横にアイコンを置くページは帯が短いので、入る字数で頭打ちにする
  const checkHeading = (t, icon) => {
    const max = icon ? Math.min(cfg.heading_max_chars, Math.floor(((W - (M + 0.8) - 0.4) * 72) / S.heading)) : cfg.heading_max_chars;
    if ([...t].length > max) warn.push(`見出しが${max}字を超える（${[...t].length}字）：${t}`);
  };

  // 文字
  const T = (s, text, o) => s.addText(text, { isTextBox: true, margin: 0, color: c.text, valign: "top", fontSize: S.body, ...o });
  const FIXED = new Set();   // 話す用で縦の真ん中に寄せる時に動かさない物（導入の1行・脚注）
  // 「**語**」は太字（報告用では地の文を灰色にし、** の中だけ本文の色の太字。11/27）。** の無い文は今までと同じ1つの文字の箱
  const runsOf = (text) => String(text).split(/\*\*/).map((t, i) => ({ text: t, options: i % 2 ? { bold: true, color: c.text } : (RR ? { color: c.sub } : {}) })).filter((r) => r.text);
  const lead = (s, text, y = H.band_height + (plain ? 0.32 : 0.25)) => {
    const plainText = String(text).replace(/\*\*/g, "");
    const maxL = RR ? RR.lead_lines || 2 : 1, nl = linesOf(plainText, S.lead, CW);
    if (RR && !/\*\*[^*]+\*\*/.test(String(text))) warn.push(`報告用なのに導入の文に要の語の太字（**語**）が無い（結論の要の語を1〜2か所 ** で囲む）：${where()}`);
    if (nl > maxL) warn.push(RR ? `導入の文が${nl}行に折れる見込み（報告用は${maxL}行まで。短くするか、脚注へ）：${where()}` : `導入の1行が2行に折れる見込み（短くするか、脚注へ）：${where()}`);
    const r = RR ? T(s, runsOf(text), { x: M, y, w: CW, h: Math.max(0.45, maxL * S.lead * 1.45 / 72 + 0.05), fontSize: S.lead, lineSpacingMultiple: 1.25 })
      : T(s, /\*\*/.test(String(text)) ? runsOf(text) : text, { x: M, y, w: CW, h: 0.45, fontSize: S.lead });
    FIXED.add(s._slideObjects[s._slideObjects.length - 1]);
    // header.rule_at: lead＝見出しの下でなく、導入の文の下にページの幅いっぱいの極細の罫線（紙面のデザイン、12/10）
    if (H.style === "rule" && H.rule_at === "lead") { s.addShape(pres.shapes.RECTANGLE, { x: M, y: y + (RR ? Math.max(0.45, maxL * S.lead * 1.45 / 72 + 0.05) : 0.45) + 0.05, w: CW, h: 0.012, fill: { color: H.rule_color === "accent" ? c.accent : c.line }, line: { color: H.rule_color === "accent" ? c.accent : c.line, width: 0 } }); FIXED.add(s._slideObjects[s._slideObjects.length - 1]); }
    return r;
  };
  // 脚注。置き場を覚え、同じページの部品と重なったら注意（17nで、中身を詰めた資料が脚注をグラフや表の上に重ねた）
  const note = (s, text, y = P.height - 0.7) => {
    const n = linesOf(text, S.note, CW - 0.5), h = n * S.note * 1.25 / 72 + 0.05;
    if (y + h > P.height - 0.12) warn.push(`脚注が${n}行で、ページの下の端（番号の所）に掛かる見込み（短くするか、本文へ）：${where()}`);
    place(M, y, CW - 0.5, y + h, "脚注");
    const r = T(s, text, { x: M, y, w: CW - 0.5, h: Math.max(0.45, h), fontSize: S.note, color: c.sub });
    FIXED.add(s._slideObjects[s._slideObjects.length - 1]);
    return r;
  };
  const B = (text, last, o = {}) => ({ text, options: { bullet: true, breakLine: !last, ...o } });

  // 形
  const box = (s, x, y, w, h, fill, line) => s.addShape(pres.shapes.RECTANGLE, { x, y, w, h, fill: { color: fill }, line: { color: line || fill, width: line ? 1.25 : 0 } });
  // カード・下の帯・対の2列の地（shape.card・shape.radius で形を変える）。
  //   card: fill＝薄い地色で塗る（既定）、line＝ふつうの地（pale）は白地に細い枠。良い・注意・悪い・強調の地色はどちらも塗る
  //   bar＝塗った地の左に、その地の色の濃い版の縦線（ふつうの地は強調の色）
  //   radius: 角の丸み（インチ。0で四角）。shadow: true で薄い影を付ける
  const SH = cfg.shape || {};
  const STRONG = { [c.accent_pale]: c.accent, [c.good_pale]: c.good, [c.caution_pale]: c.caution, [c.bad_pale]: c.bad, [c.pale]: c.accent };
  (c.categories || []).forEach((x) => { STRONG[x.pale] = STRONG[x.pale] || x.color; });
  const SHADOW = { type: "outer", color: "000000", opacity: 0.12, blur: 6, offset: 2, angle: 90 };
  // shape.tone_fill：tone（既定）＝調子の地色で塗る／pale＝調子のカードもふつうのカードの地で塗り、調子の色の細い線で囲む（教科書）／
  //   none＝どのカードも地を塗らず（地の色のまま）、調子の色かふつうの線の色の細い線で囲む（雑誌）。11/19
  const TF = SH.tone_fill || "tone";
  // 大きな数字の書体（font.number_face。無ければ本文の書体のまま。雑誌は見出しと揃えて明朝。11/19）
  const NF = cfg.font.number_face ? { fontFace: cfg.font.number_face } : {};
  const panel = (s, x, y, w, h, fill) => {
    const r = SH.radius || 0;
    let lined = SH.card === "line" && fill === c.pale, lineCol = c.line;
    if (TF === "none") { lined = true; lineCol = fill === c.pale ? c.line : STRONG[fill] || c.line; }
    else if (TF === "pale" && fill !== c.pale && STRONG[fill]) { lineCol = STRONG[fill]; }
    const fillCol = TF === "none" ? PG : TF === "pale" && STRONG[fill] && fill !== c.pale ? c.pale : lined ? PG : fill;
    const edge = TF === "pale" && fill !== c.pale && STRONG[fill] ? { color: lineCol, width: 0.75 } : lined ? { color: lineCol, width: TF === "none" ? 0.75 : 1 } : { color: fill, width: 0 };
    const o = { x, y, w, h, fill: { color: fillCol }, line: edge, ...(SH.shadow ? { shadow: { ...SHADOW } } : {}) };
    const out = r > 0 ? s.addShape(pres.shapes.ROUNDED_RECTANGLE, { ...o, rectRadius: r }) : s.addShape(pres.shapes.RECTANGLE, o);
    if (SH.card === "bar" && STRONG[fill]) s.addShape(pres.shapes.RECTANGLE, { x, y, w: 0.07, h, fill: { color: STRONG[fill] }, line: { color: STRONG[fill], width: 0 } });
    return out;
  };
  function card(s, { x, y, w, h, head, body, color, fill = c.pale, bodySize = S.body, headSize = S.card_head }) {
    panel(s, x, y, w, h, fill);
    T(s, head, { x: x + 0.2, y: y + 0.15, w: w - 0.4, h: 0.45, fontSize: headSize, bold: true, color: color || c.text, valign: "middle" });
    if (body) T(s, body, { x: x + 0.2, y: y + 0.75, w: w - 0.4, h: h - 0.9, fontSize: bodySize, paraSpaceAfter: 5 });
  }
  function numCircle(s, n, x, y, d, fill, size) {
    s.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color: fill }, line: { color: fill, width: 0 } });
    T(s, String(n), { x, y, w: d, h: d, fontSize: size || Math.round(d * 30), bold: true, color: "FFFFFF", align: "center", valign: "middle" });
  }
  const arrow = (s, x, y, len) => s.addShape(pres.shapes.LINE, { x, y, w: len, h: 0, line: { color: c.text, width: 1.5, endArrowType: "triangle" } });

  // 表
  // 表の頭の行（shape.table_head）：fill＝紺の地に白い字（既定）、light＝強調の地色に紺の字、pale＝ふつうのカードの地に見出しの色の字（報告、11/27）
  // 表の線の引き方（table.style）：grid＝全部の罫線（既定）、lines＝横の線だけ、zebra＝線なしで1行おきに地色、
  //   minimal＝頭の行は地色なしで下に太い線、ほかは薄い横の線だけ
  const TS = cfg.table?.style || "grid";
  const NONE = { type: "none" }, ln = (pt, color) => ({ type: "solid", pt, color });
  const BODY_BORDER = { lines: [ln(0.75, c.line), NONE, ln(0.75, c.line), NONE], zebra: [NONE, NONE, NONE, NONE], minimal: [NONE, NONE, ln(0.5, c.line), NONE] }[TS] || ln(0.75, c.line);
  const TH = (t, o = {}) => (TS === "minimal"
    ? { text: t, options: { bold: true, color: HD, align: "center", valign: "middle", border: [NONE, NONE, ln(1.75, HD), NONE], ...o } }
    // table_head: none＝頭の行は地を塗らず、見出しの色の太字（濃い地の上の格子の表。12/10）
    : SH.table_head === "none" ? { text: t, options: { bold: true, color: HD, align: "center", valign: "middle", ...o } }
    : { text: t, options: { bold: true, color: ["light", "pale"].includes(SH.table_head) ? HD : "FFFFFF", fill: { color: SH.table_head === "light" ? c.accent_pale : SH.table_head === "pale" ? c.pale : c.base }, align: "center", valign: "middle", ...o } });
  const TD = (t, o = {}) => ({ text: t, options: { color: c.text, valign: "middle", ...o } });
  const tableOpts = (x, y, w, colW, o = {}) => ({ x, y, w, colW, fontSize: S.body, fontFace: cfg.font.face, border: BODY_BORDER, margin: [0.05, 0.1, 0.05, 0.1], rowH: 0.45, ...o });
  const heatShade = (n) => { let col = c.heatmap_steps[0][1]; c.heatmap_steps.forEach(([t, v]) => { if (n >= t) col = v; }); return col; };
  const heatWhite = (n) => n >= c.heatmap_white_from;

  // グラフ
  const ch = cfg.chart;
  // 強調しない棒・線の色（chart.muted）：grey＝灰（既定）、tint＝強調の色を地の色へ薄めた色
  const mixHex = (a, b, t) => { const A = [0, 2, 4].map((i) => parseInt(a.slice(i, i + 2), 16)), Bc = [0, 2, 4].map((i) => parseInt(b.slice(i, i + 2), 16)); return A.map((v, i) => Math.round(v + (Bc[i] - v) * t).toString(16).padStart(2, "0")).join("").toUpperCase(); };
  const MUTED = ch.muted === "tint" ? mixHex(c.accent, PG, 0.68) : c.muted;
  const MUTED_STEPS = ch.muted === "tint" ? [mixHex(c.accent, PG, 0.5), mixHex(c.accent, PG, 0.8)] : c.muted_steps;
  // 値の字の書式：format を渡さない時は、値の小数の桁（2桁まで）に合わせる。グラフの道具の既定（#,##0）は小数を丸め、1.67 を「2」と書いてしまう
  const autoFormat = (vals) => { const d = Math.min(2, Math.max(0, ...vals.map((v) => (String(v).split(".")[1] || "").length))); return d ? "#,##0." + "0".repeat(d) : "#,##0"; };
  // 棒が多く、値の字が隣の棒の字と重なる見込みか（字の幅＞棒1本の場所）
  const crowded = (vals, fmt, wAvail, n) => { const d = (fmt.split(".")[1] || "").length; const longest = Math.max(...vals.map((v) => textW(Number(v).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }), 12))); return longest > wAvail / n - 0.05; };
  const chartBase = () => ({
    catAxisLabelColor: c.text, valAxisLabelColor: c.sub,
    catAxisLabelFontFace: "+mn-lt", valAxisLabelFontFace: "+mn-lt", dataLabelFontFace: "+mn-lt", legendFontFace: "+mn-lt",
    catAxisLabelFontSize: 12, valAxisLabelFontSize: S.note, dataLabelFontSize: 12, legendFontSize: 11, legendColor: c.text,
    catAxisLineShow: ch.axis_line !== false, catAxisLineColor: c.line,
    valGridLine: ch.gridlines ? { color: c.line, size: 0.5 } : { style: "none" }, catGridLine: { style: "none" },
    valAxisHidden: ch.hide_value_axis, showLegend: false, showValue: ch.show_values, dataLabelColor: c.text, dataLabelFontBold: true,
    barGapWidthPct: ch.bar_gap,
  });

  // アイコン
  const ICON = {};
  for (const [k, v] of Object.entries(cfg.icons)) {
    const [set, nm] = v.icon.split("/");
    const comp = iconSets[set]?.[nm];
    if (!comp) throw new Error(`アイコンが見つからない：${v.icon}`);
    ICON[k] = { c: comp, color: c[v.color] || v.color, colorKey: v.color, name: v.name, where: v.where };
  }
  const iconCache = new Map();
  async function iconData(Comp, color) {
    const key = Comp.name + color;
    if (!iconCache.has(key)) {
      const svg = ReactDOMServer.renderToStaticMarkup(React.createElement(Comp, { color: "#" + color, size: 256 }));
      iconCache.set(key, "image/png;base64," + (await sharp(Buffer.from(svg)).png().toBuffer()).toString("base64"));
    }
    return iconCache.get(key);
  }
  const iconCount = new Map();
  const exempt = new Set(); // アイコンの一覧のページなど、数の上限を見ないページ
  const allowManyIcons = (s) => exempt.add(s);
  async function iconCircle(s, ic, x, y, d, fill, iconColor = "FFFFFF") {
    iconCount.set(s, (iconCount.get(s) || 0) + 1);
    if (!exempt.has(s) && iconCount.get(s) === cfg.icon_rules.max_per_slide + 1) warn.push(`1枚のアイコンが${cfg.icon_rules.max_per_slide}個を超える：${where()}`);
    s.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color: fill || ic.color }, line: { color: fill || ic.color, width: 0 } });
    const p = d * 0.22;
    s.addImage({ data: await iconData(ic.c, iconColor), x: x + p, y: y + p, w: d - 2 * p, h: d - 2 * p });
  }
  const titleIcon = (s, ic) => { const b = titleBox(!!partName), d = Math.min(0.66, H.band_height - 0.34), y = b.y + b.h / 2 - d / 2; return plain ? iconCircle(s, ic, M - 0.05, y, d, c.accent_pale, ic.color) : iconCircle(s, ic, M - 0.05, y, d, "FFFFFF", c.base); };

  // ページ
  // 表紙。style で形を選ぶ（dark・light・split・half・figure。渡さなければデザインの既定）。
  //   figure の時は figure: { value: "−21%", label: "問い合わせの件数" } で、右の紺の所に結論の数字を大きく置く
  function cover(title, sub, { style, figure, line } = {}) {
    let st = style || CS;
    if (!coverLooks[st]) { warn.push(`表紙の style「${style}」は無い（dark・light・split・half・figure）`); st = CS; }
    if (st === "figure" && !figure?.value) { warn.push("表紙の style が figure なのに figure の value が無い（数字が無ければ別の形に）"); st = CS; }
    const lk = coverLooks[st], fit = Math.floor((coverW(lk) * 72) / S.cover_title);
    const lines = String(title).split("\n"), maxC = Math.min(cfg.cover_title_max_chars, fit);
    if (lines.length > 2) warn.push(`表紙の題が${lines.length}行（2行まで）：${title.replace(/\n/g, "／")}`);
    lines.forEach((l) => { if ([...l].length > maxC) warn.push(`表紙の題の1行が${maxC}字を超える（${[...l].length}字。語の切れ目で改行する）：${l}`); });
    pres.title = title.replace(/\n/g, "");
    pres.addSection({ title: "表紙" }); section = "表紙"; coverMade = true;
    slideNo++; slideTitle = title;
    // 横線の有無：渡さなければ題の字から決める（同じ題ならいつも同じ。資料ごとに線のある・ない表紙が混ざる）
    const withLine = line ?? [...String(title)].reduce((a, ch) => a + ch.codePointAt(0), 0) % 2 === 0;
    const s = pres.addSlide({ masterName: (st === CS ? "TITLE" : `TITLE_${st}`) + (withLine ? "" : "_NOLINE"), sectionTitle: section });
    s.addText(title, { placeholder: "title" });
    s.addText(sub, { placeholder: "body" });
    if (st === "figure") {
      const fw = W - FIGX - 0.9;
      // 入りきらない時は、字を小さくして1行に収める（40ptまで）。それでも入らない時だけ注意（11/19）
      let vpt = Math.round(S.big_number * 1.6);
      while (bigW(figure.value, vpt) > fw && vpt > 40) vpt -= 2;
      if (bigW(figure.value, vpt) > fw) warn.push(`表紙の数字「${figure.value}」が右の紺の所に入らない見込み（短くするか、単位を label へ）`);
      if (figure.label) T(s, figure.label, { x: FIGX + 0.45, y: 2.0, w: fw, h: 0.5, fontSize: 16, bold: true, color: c.on_dark_sub, valign: "bottom" });
      T(s, figure.value, { x: FIGX + 0.45, y: 2.55, w: fw, h: 1.3, fontSize: vpt, bold: true, color: "FFFFFF", valign: "middle", fontFace: HF });
      if (figure.sub) T(s, figure.sub, { x: FIGX + 0.45, y: 3.9, w: fw, h: 0.8, fontSize: 14, color: c.on_dark_sub, valign: "top" });
    }
    return s;
  }
  // icon を渡すと題の横に丸のアイコン（非同期なので await する）
  async function content(title, { icon } = {}) {
    checkHeading(title, icon);
    slideNo++; slideTitle = title;
    const master = (icon ? "CONTENT_ICON" : "CONTENT") + (partName ? "_LABEL" : "");
    // 表紙の無い資料（報告用の既定、11/27）は、初めの本文のページで「表紙」の節を作る（表紙のある資料は今のまま）
    if (section === "表紙" && !coverMade) { pres.addSection({ title: "表紙" }); coverMade = true; }
    const s = pres.addSlide({ masterName: master, sectionTitle: section });
    contentPages.add(slideNo);
    pageOf[slideNo] = s;
    if (partName) T(s, partName, { x: icon ? M + 0.8 : M, y: TOP.label, w: W - (icon ? M + 0.8 : M) - 0.4, h: 0.26, fontSize: S.part_label, bold: true, color: plain ? c.accent : c.accent_light, valign: "middle" });
    const hn = headNumber();
    s.addText(hn ? [{ text: hn + "　", options: { color: c.accent } }, { text: title }] : title, { placeholder: "title" });
    if (icon) await titleIcon(s, icon);
    return s;
  }
  // 見出しの左の番号（header.number：none＝付けない〈既定〉／part＝章の名前の頭の番号と章の中の何枚目「2-3」、章が無ければ通しの番号／page＝本文のページの通しの番号。教科書のデザイン、11/19）
  let numPart = null, numInPart = 0, numAll = 0;
  function headNumber() {
    const mode = H.number || "none";
    if (mode === "none") return "";
    numAll++;
    const pn = (partName.match(/^\s*(\d+)/) || [])[1];
    if (mode === "part" && pn) {
      if (numPart !== pn) { numPart = pn; numInPart = 0; }
      numInPart++;
      return `${pn}-${numInPart}`;
    }
    return String(numAll);
  }
  // 目次。章の数に合わせて行の高さを縮める（3つまでは前と同じ見た目、8つまで1枚に入る）
  async function toc(items) {
    const s = await content("目次");
    if (items.length > 8) warn.push(`目次の章が${items.length}つ（8つまで。章をまとめる）：${where()}`);
    const step = Math.min(1.6, 4.95 / Math.max(items.length, 1)), k = step / 1.6;
    const sq = Math.max(0.55, 1.0 * k), withBody = step >= 0.85;
    items.forEach((it, i) => {
      const y = 1.6 + i * step;
      box(s, 0.8, y, sq, sq, c.base);
      T(s, String(i + 1), { x: 0.8, y, w: sq, h: sq, fontSize: Math.max(20, Math.round(36 * k)), bold: true, color: "FFFFFF", align: "center", valign: "middle" });
      const hx = 0.8 + sq + 0.3, hh = withBody ? sq * 0.5 : sq;
      T(s, it.h, { x: hx, y: y + 0.02, w: 9.7 - hx + 0.4, h: hh, fontSize: Math.max(16, Math.round(22 * Math.sqrt(k))), bold: true, valign: "middle" });
      if (withBody) T(s, it.b, { x: hx, y: y + sq * 0.55, w: 9.7 - hx + 0.4, h: sq * 0.4, fontSize: Math.max(12, Math.round(14 * Math.sqrt(k))), color: c.sub, valign: "middle" });
      if (it.p) T(s, it.p, { x: 10.5, y: y + 0.02, w: 2.0, h: hh, fontSize: 14, color: c.sub, align: "right", valign: "middle" });
      if (i < items.length - 1) s.addShape(pres.shapes.LINE, { x: hx, y: y + sq + (step - sq) / 2, w: 12.5 - hx, h: 0, line: { color: c.line, width: 0.75 } });
    });
    return s;
  }
  // 章の名前：これより後の本文のページの帯に、見出しの上に小さく出す（中扉を置かずに章の区切りを見せる）
  function part(name) {
    partName = name; section = name;
    pres.addSection({ title: name });
  }
  function chapter(n, name, body) {
    section = `${n} ${name}`; partName = `${n}. ${name}`;
    pres.addSection({ title: section });
    slideNo++; slideTitle = name;
    const s = pres.addSlide({ masterName: "SECTION", sectionTitle: section });
    box(s, SNX, 2.5, 1.4, 1.4, c.accent);
    T(s, String(n), { x: SNX, y: 2.5, w: 1.4, h: 1.4, fontSize: S.section_number, bold: true, color: "FFFFFF", align: "center", valign: "middle" });
    s.addText(name, { placeholder: "title" });
    s.addText(body, { placeholder: "body" });
    return s;
  }

  // ───────── 組み方の部品（座標を決めずに、よく使う並べ方を1行で置く）
  // ページの中の場所。帯の下に導入の1行（lead）を置いたら top は1.9、置かなければ1.4
  // 報告用は導入の文が2行まで入るので、導入を置いたページの中身は下から始める
  const AREA = { x: M, w: CW, top: (hasLead = true) => (plain ? (hasLead ? (RR ? 2.6 : 2.3) : 1.7) : (hasLead ? (RR ? 2.35 : 1.9) : 1.4)), bottom: P.height - 0.85 };
  // 部品の置き場を覚え、ページの下（脚注と番号の帯）に掛からないか、同じページの別の部品と重ならないかを見る
  const placed = {};
  // ページごとに使った組み方を覚える（同じ組み方のページが続くのを見つけるため）。asKind は、横の段・2段・お願いの表のように
  // 中でカードや表を呼ぶ部品が、自分の名前で覚えさせる時に使う
  const kinds = {}, tableHeads = {}, contentPages = new Set(), pageOf = {};
  let asKind = null;
  const mark = (k) => { (kinds[slideNo] = kinds[slideNo] || new Set()).add(k); };
  const place = (x, y0, w, y1, what) => {
    if (what !== "脚注") mark(asKind || what);
    const over = y1 - (P.height - 0.7);
    if (what !== "脚注" && over > 0.2) warn.push(`${what}の下の端が脚注の所まで${over.toFixed(1)}下がる見込み（yを上げるか、rowH・hを縮めるか、行を減らす）：${where()}`);
    const list = (placed[slideNo] = placed[slideNo] || []);
    for (const o of list) {
      const dy = Math.min(y1, o.y1) - Math.max(y0, o.y0);
      // 下の帯（示唆の帯）は薄い地色で、少しの重なりでも字が隠れるので、0.05から見る。ほかの部品どうしは0.25から
      const lim = what === "脚注" || o.what === "脚注" ? 0.02 : what === "示唆の帯" || o.what === "示唆の帯" ? 0.05 : 0.25;
      if (x < o.x + o.w - 0.05 && o.x < x + w - 0.05 && dy > lim) warn.push(`${what}が同じページの${o.what}と${dy.toFixed(1)}重なる見込み（yかrowH・hを直す）：${where()}`);
    }
    list.push({ x, y0, w, y1, what });
  };
  const overBottom = (yEnd, what, x = M, y0 = yEnd, w = CW) => place(x, y0, w, yEnd, what);
  // 左右に分ける：wide＝広い左（グラフ・表）＋狭い右（カード）、half＝半分ずつ
  const split = (kind = "wide") => kind === "half"
    ? { left: { x: M, w: (CW - 0.33) / 2 }, right: { x: M + (CW + 0.33) / 2, w: (CW - 0.33) / 2 } }
    : { left: { x: M, w: 8.0 }, right: { x: M + 8.4, w: CW - 8.4 } };
  // 調子（tone）→ 字の色と地色
  const TONE = {
    accent: [c.accent, c.accent_pale], good: [c.good, c.good_pale], caution: [c.caution, c.caution_pale], bad: [c.bad, c.bad_pale],
    base: [HD, c.pale], plain: [c.text, c.pale], muted: [c.sub, c.pale],
  };
  const tone = (t) => (typeof t === "number" ? [c.categories[t % c.categories.length].color, c.categories[t % c.categories.length].pale] : TONE[t || "plain"] || TONE.plain);
  const bodyText = (b) => (Array.isArray(b) ? b.map((t, i) => B(t, i === b.length - 1)) : b);
  // 字の幅の見込み（インチ）：全角1字＝文字の大きさ、半角は0.55字
  const textW = (t, pt) => [...String(t)].reduce((a, ch) => a + (/[\x20-\x7e]/.test(ch) ? 0.55 : 1), 0) * pt / 72;
  // 太字の大きな数字の幅の見込み：数字・記号は細い字より幅を取り、書体で揺れるので、半角0.62字に1割増し
  const bigW = (t, pt) => [...String(t)].reduce((a, ch) => a + (/[\x20-\x7e]/.test(ch) ? 0.62 : 1), 0) * pt / 72 * 1.1;
  const linesOf = (t, pt, w) => String(t).split("\n").reduce((a, l) => a + Math.max(1, Math.ceil(textW(l, pt) / w)), 0);
  // 箇条書きの高さの見込み（行の高さ1.2倍＋段落の間5pt、箇条の印の分だけ幅を引く）
  const bodyH = (b, pt, w) => { const arr = Array.isArray(b) ? b : [b], bw = Array.isArray(b) ? w - 0.3 : w; return arr.reduce((a, t) => a + linesOf(t, pt, bw) * pt * 1.2 / 72 + 5 / 72, 0); };

  // カードの頭の形（shape.card_head_style）：plain＝地の上に色の字（既定）、band＝頭を調子の濃い色の帯にして白い字、
  //   rule＝頭の下に調子の色の短い線
  const CH = SH.card_head_style || "plain";
  // カードを横に並べる（2〜4枚）。item：{ head, body（文字か文字の並び）, tone, icon（ICONの名前）, number, value（大きな数字）, sub（数字の下の小さな字） }
  async function cardsRow(s, items, { x = M, w = CW, y, h, gap = SH.gap ?? 0.23, headSize = S.card_head, bodySize = S.body } = {}) {
    const [lo, hi] = cfg.layout_rules.cards_in_a_row;
    place(x, y, w, y + h, "カード");
    // 1枚だけは、右の狭い列に置く時はよい（ページの幅いっぱいの1枚は注意）
    if (items.length > hi || (items.length < lo && w > CW / 2)) warn.push(`カードの横並びが${items.length}枚（決まりは${lo}〜${hi}枚。多い時は2段か表）：${where()}`);
    talkWarn("カード", items, where());
    const cw = (w - gap * (items.length - 1)) / items.length;
    // 話す用：大きな数字の無いカードは、高さを中身に合わせて縮める（字の少ないカードの下半分が空かないように。11/19）
    if (TR && !items.some((it) => it.value)) {
      const top = CH === "band" ? 0.95 : CH === "rule" ? 0.92 : 0.85;
      const need = (bs) => top + Math.max(0, ...items.map((it) => (it.body ? bodyH(it.body, bs, cw - 0.4) : 0))) + 0.3;
      // 空きがあれば、本文を大きくする（+6・+4・+2ptの入る所まで。頭も合わせて）。入らない時は今の大きさ（11/20）
      const up = [6, 4, 2].find((d) => need(bodySize + d) <= h * 0.85 && items.every((it) => linesOf(it.head, headSize + d * 0.7, cw - 1.0) <= 2));
      if (up) { bodySize += up; headSize += Math.round(up * 0.7); }
      h = Math.min(h, Math.max(1.6, need(bodySize)));
    }
    for (let i = 0; i < items.length; i++) {
      const it = items[i], cx = x + i * (cw + gap), [col, pale] = tone(it.tone);
      // 頭に太い線の形（top）は、地をどれもふつうの地色にそろえ、色は線と番号だけで見分ける（12/10）
      panel(s, cx, y, cw, h, it.fill || (CH === "top" ? c.pale : pale));
      const plainTone = !it.tone || ["plain", "muted", "base"].includes(it.tone);
      const bandCol = plainTone ? c.base : col, onBand = CH === "band", onTop = CH === "top";
      // card_head_style: top＝カードの頭に太い色の線、その下に大きな番号（見出しの書体・線の色）と頭（紙面のデザイン、12/10）
      // 濃い地のデザインでは紺の線と番号が地に沈むので、ふつうのカードは比べる相手の色（muted）にする（夜光、12/10）
      const topCol = plainTone ? (DARK_PAGE ? c.muted : c.base) : col;
      if (onTop) s.addShape(pres.shapes.RECTANGLE, { x: cx, y, w: cw, h: 0.07, fill: { color: topCol }, line: { color: topCol, width: 0 } });
      const topNum = onTop && it.number != null, topShift = onTop ? (topNum ? 0.75 : 0.12) : 0;
      if (topNum) T(s, String(it.number), { x: cx + 0.2, y: y + 0.2, w: cw - 0.4, h: 0.6, fontSize: 28, bold: true, color: topCol, fontFace: HF, valign: "middle" });
      if (onBand) s.addShape(pres.shapes.RECTANGLE, { x: cx, y, w: cw, h: 0.75, fill: { color: bandCol }, line: { color: bandCol, width: 0 } });
      let hx = cx + 0.2;
      if (it.icon) { await iconCircle(s, ICON[it.icon], cx + 0.2, y + (onBand ? 0.125 : 0.18), 0.5, onBand ? "FFFFFF" : undefined, onBand ? bandCol : undefined); hx = cx + 0.85; }
      else if (it.number != null && !onTop) {
        if (onBand) { s.addShape(pres.shapes.OVAL, { x: cx + 0.2, y: y + 0.145, w: 0.46, h: 0.46, fill: { color: "FFFFFF" }, line: { color: "FFFFFF", width: 0 } }); T(s, String(it.number), { x: cx + 0.2, y: y + 0.145, w: 0.46, h: 0.46, fontSize: 14, bold: true, color: bandCol, align: "center", valign: "middle" }); }
        else numCircle(s, it.number, cx + 0.2, y + 0.2, 0.46, col, 14);
        hx = cx + 0.82;
      }
      T(s, it.head, { x: hx, y: y + (onBand ? 0.095 : 0.15) + topShift, w: cx + cw - 0.2 - hx, h: 0.56, fontSize: headSize, bold: true, color: onBand ? "FFFFFF" : onTop ? c.text : col, valign: "middle" });
      if (CH === "rule") s.addShape(pres.shapes.RECTANGLE, { x: cx + 0.2, y: y + 0.78, w: 0.6, h: 0.035, fill: { color: plainTone ? c.accent : col }, line: { color: plainTone ? c.accent : col, width: 0 } });
      let by = y + (onBand ? 0.95 : CH === "rule" ? 0.92 : 0.85) + topShift - (onTop ? 0.1 : 0);
      const tw = cw - 0.4, label = `${where()}の「${it.head}」のカード`;
      if (linesOf(it.head, headSize, cx + cw - 0.2 - hx) > 2) warn.push(`カードの頭が2行を超える見込み（短く）：${label}`);
      if (it.value) {
        const vpt = Math.min(S.big_number, 36);
        if (bigW(it.value, vpt) > tw) warn.push(`大きな数字がカードの幅に入らず2行に折れる見込み（「約」や単位を sub へ移すか、カードを減らす）：${label}`);
        T(s, it.value, { x: cx + 0.2, y: by, w: tw, h: 0.8, fontSize: vpt, bold: true, color: col, valign: "middle", ...NF });
        by += 0.85;
        if (it.sub) {
          const n = linesOf(it.sub, 12, tw), sh = n * 12 * 1.2 / 72 + 0.05;
          T(s, it.sub, { x: cx + 0.2, y: by, w: tw, h: Math.max(0.35, sh), fontSize: 12, color: c.sub }); by += Math.max(0.35, sh) + 0.1;
        }
      }
      // 字の下端の見込み：大きな数字は枠0.8の中ほどで約0.7まで、小さな字は1行0.2
      const inkBottom = !it.value ? by : (it.sub ? y + 1.7 + linesOf(it.sub, 12, tw) * 0.2 : y + 1.55) + (onBand ? 0.1 : CH === "rule" ? 0.07 : 0);
      if (inkBottom > y + h - 0.05) warn.push(`カードの字が下の端を超える見込み（hを${(inkBottom - y + 0.15).toFixed(1)}以上にするか、字を短く）：${label}`);
      else if (it.body) {
        const need = bodyH(it.body, bodySize, tw), have = y + h - by - 0.15;
        if (need > have + 0.1) warn.push(`カードの字が下の端を超える見込み（hを${(h + need - have).toFixed(1)}以上にするか、字を短く）：${label}`);
        T(s, bodyText(it.body), { x: cx + 0.2, y: by, w: tw, h: have, fontSize: bodySize, paraSpaceAfter: 5 });
      }
    }
    return { y, h };
  }
  // 数字のタイル（11/19）。数字が4〜6つで、それぞれに前との比べ（増減）がある時。2〜3つなら横1段、4つは2×2、5〜6つは2段×3。
  //   item：{ label, value, delta（"+45万円（+1.7%）"のように符号つき）, note（小さな補足）, lowerIsBetter（少ない方が良い数）, dir（"up"・"down"・"flat"。符号で決まらない時） }
  //   タイルは地の色のまま（ふつうのカードの地）。数字は字の色、増減だけを▲▼と良い・悪いの色にする。白地・濃い地のどのデザインでも使える
  function kpiTiles(s, items, { x = M, w = CW, y, h, gap = SH.gap ?? 0.25 } = {}) {
    if (items.length < 2 || items.length > 6) warn.push(`数字のタイルが${items.length}つ（2〜6つ。7つ以上は表）：${where()}`);
    talkWarn("数字のタイル", items, where());
    const n = items.length, cols = n <= 3 ? n : n === 4 ? 2 : 3, rows = Math.ceil(n / cols);
    const hh = h || Math.min(AREA.bottom - y, rows * 2.05 + (rows - 1) * gap);
    place(x, y, w, y + hh, "数字のタイル");
    const tw = (w - gap * (cols - 1)) / cols, th = (hh - gap * (rows - 1)) / rows;
    // 数字の大きさ：名前・増減・補足の場所を残して、タイルの高さに収まる大きさ（大きな数字の1.05倍まで）
    let vpt = Math.max(20, Math.min(Math.round(S.big_number * 1.05), Math.floor((th - 0.5 - 0.38 - 0.4) * 72 / 1.15)));
    while (vpt > 24 && items.some((it) => bigW(it.value, vpt) > tw - 0.5)) vpt -= 2;   // 幅に入るまで、どのタイルも同じ大きさで小さくする
    const dirOf = (it) => it.dir || (/^\s*[+＋▲↑]/.test(String(it.delta || "")) ? "up" : /^\s*[-−▼↓]/.test(String(it.delta || "")) ? "down" : "flat");
    items.forEach((it, i) => {
      const tx = x + (i % cols) * (tw + gap), ty = y + Math.floor(i / cols) * (th + gap), label = `${where()}の「${it.label}」のタイル`;
      panel(s, tx, ty, tw, th, c.pale);
      if (linesOf(it.label, S.card_head * 0.85, tw - 0.4) > 1) warn.push(`数字のタイルの名前が1行に入らない見込み（短く）：${label}`);
      T(s, it.label, { x: tx + 0.25, y: ty + 0.1, w: tw - 0.5, h: 0.4, fontSize: Math.round(S.card_head * 0.85), bold: true, color: c.sub, valign: "middle" });
      if (bigW(it.value, vpt) > tw - 0.5) warn.push(`数字のタイルの数字が幅に入らない見込み（単位を label へ移すか、タイルを減らす）：${label}`);
      T(s, String(it.value), { x: tx + 0.25, y: ty + 0.5, w: tw - 0.5, h: vpt / 72 * 1.15, fontSize: vpt, bold: true, color: c.text, valign: "middle", ...NF });
      let yy = ty + 0.5 + vpt / 72 * 1.15 + 0.03;
      if (it.delta != null && it.delta !== "") {
        const d = dirOf(it), good = d === "flat" ? null : (d === "up") !== !!it.lowerIsBetter;
        const col = good == null ? c.sub : good ? c.good : c.bad, mark = d === "up" ? "▲" : d === "down" ? "▼" : "→";
        const txt = String(it.delta).replace(/^\s*[▲▼↑↓]\s*/, "");
        T(s, [{ text: mark + " ", options: { color: col, bold: true } }, { text: txt, options: { color: col, bold: true } }], { x: tx + 0.25, y: yy, w: tw - 0.5, h: 0.36, fontSize: S.body + 1, valign: "middle" });
        yy += 0.38;
      }
      if (it.note) {
        if (yy + 0.35 > ty + th) warn.push(`数字のタイルの補足が入らない見込み（h を大きくするか、補足を短く）：${label}`);
        T(s, it.note, { x: tx + 0.25, y: yy, w: tw - 0.5, h: 0.35, fontSize: S.note, color: c.sub, valign: "top" });
      }
    });
  }
  // 順番のある段を横に（4つまで）。番号の丸と矢印
  async function stepsRow(s, steps, { x = M, w = CW, y, h } = {}) {
    if (steps.length > cfg.layout_rules.steps_horizontal_max) warn.push(`横の段が${steps.length}つ（${cfg.layout_rules.steps_horizontal_max}つを超えたら stepsColumn）：${where()}`);
    const gap = 0.33, cw = (w - gap * (steps.length - 1)) / steps.length;
    asKind = "横の段";
    let g = { y, h };
    try { g = await cardsRow(s, steps.map((st, i) => ({ tone: "accent", ...st, number: i + 1 })), { x, w, y, h, gap }); } finally { asKind = null; }
    for (let i = 0; i < steps.length - 1; i++) arrow(s, x + (i + 1) * cw + i * gap + 0.04, g.y + g.h / 2, gap - 0.08);
  }
  // 順番のある段を縦に（5つ以上）。step：{ head, body（1行）, tone }
  function stepsColumn(s, steps, { x = M, w = CW, y, rowH = 0.62, headW = 3.0 } = {}) {
    mark("縦の段");
    steps.forEach((st, i) => {
      const yy = y + i * rowH, [col] = tone(st.tone || "accent");
      if (i % 2 === 0) box(s, x, yy, w, rowH - 0.06, c.pale);
      numCircle(s, i + 1, x + 0.12, yy + (rowH - 0.06 - 0.4) / 2, 0.4, col, 13);
      T(s, st.head, { x: x + 0.7, y: yy, w: headW, h: rowH - 0.06, bold: true, valign: "middle", color: col });
      if (st.body) T(s, st.body, { x: x + 0.8 + headW, y: yy, w: w - headW - 1.0, h: rowH - 0.06, valign: "middle", fontSize: 12 });
    });
  }
  // 同格の項目が5つ以上で、区切りに意味がある時：上の段を多く2段に。labels は各段の小見出し
  async function twoRows(s, top, bottom, { labels = [], y = 1.25, h = 2.2, ...o } = {}) {
    const ly = (yy, t, tn) => t && T(s, t, { x: M, y: yy, w: 6, h: 0.4, fontSize: 14, bold: true, color: tone(tn)[0], valign: "middle" });
    asKind = "2段";
    try {
      ly(y, labels[0], top[0]?.tone); await cardsRow(s, top, { y: y + 0.45, h, ...o });
      const y2 = y + 0.45 + h + 0.15;
      ly(y2, labels[1], bottom[0]?.tone); await cardsRow(s, bottom, { y: y2 + 0.45, h, ...o });
    } finally { asKind = null; }
  }
  // 大きな数字だけを横に並べる（2〜4つ）。カードの箱を使わず、間に細い縦の線。item：{ value, label, sub, tone }
  // 要点の数字・比べる案の数字を、箱に入れずに見せる時（カードの横並びが続く資料の息抜き）
  function bigNumbers(s, items, { x = M, w = CW, y, h = 2.0 } = {}) {
    place(x, y, w, y + h, "大きな数字");
    if (items.length < 2 || items.length > 4) warn.push(`大きな数字が${items.length}つ（2〜4つ）：${where()}`);
    talkWarn("大きな数字", items, where());
    const vpt = Math.round(S.big_number * 1.2), gap = 0.4, cw = (w - gap * (items.length - 1)) / items.length;
    items.forEach((it, i) => {
      const cx = x + i * (cw + gap), [col] = tone(it.tone || "accent");
      if (i > 0) s.addShape(pres.shapes.LINE, { x: cx - gap / 2, y: y + 0.1, w: 0, h: h - 0.2, line: { color: c.line, width: 1 } });
      if (bigW(it.value, vpt) > cw) warn.push(`大きな数字が幅に入らない見込み（単位を label・sub へ移すか、数を減らす）：${where()}の「${it.value}」`);
      if (it.label) T(s, it.label, { x: cx, y, w: cw, h: 0.4, fontSize: 14, bold: true, valign: "middle" });
      T(s, it.value, { x: cx, y: y + 0.42, w: cw, h: 0.95, fontSize: vpt, bold: true, color: col, valign: "middle", ...NF });
      if (it.sub) {
        if (linesOf(it.sub, 12, cw) * 0.2 > h - 1.45) warn.push(`大きな数字の下の字が入らない見込み（hを大きくするか、字を短く）：${where()}の「${it.value}」`);
        T(s, it.sub, { x: cx, y: y + 1.42, w: cw, h: h - 1.45, fontSize: 12, color: c.sub });
      }
    });
  }
  // 同格の項目の縦の並び（3〜6つ）。左にアイコンか番号の丸、頭、右に1〜2行の説明。カードに入りきらない長めの説明や、
  // カードの横並びが続く時の替え。item：{ head, body（文字か文字の並び）, icon（ICONの名前）, number, tone }
  async function iconList(s, items, { x = M, y, w = CW, rowH, headW = 3.4 } = {}) {
    if (items.length < 3 || items.length > 6) warn.push(`縦の並びが${items.length}つ（3〜6つ。2つならカード、7つ以上は表）：${where()}`);
    talkWarn("縦の並び", items, where());
    const rh = rowH || Math.min(1.15, (AREA.bottom - y) / items.length);
    place(x, y, w, y + rh * items.length, "縦の並び");
    const d = Math.min(0.55, rh - 0.25), bx = x + d + 0.3 + headW + 0.25, bw = x + w - bx;
    for (let i = 0; i < items.length; i++) {
      const it = items[i], yy = y + i * rh, [col, pale] = tone(it.tone || "accent");
      if (i > 0) s.addShape(pres.shapes.LINE, { x, y: yy, w, h: 0, line: { color: c.line, width: 0.75 } });
      const cy = yy + (rh - d) / 2;
      if (it.icon) await iconCircle(s, ICON[it.icon], x, cy, d, pale, col);
      else if (it.number != null) numCircle(s, it.number, x, cy, d, col, 14);
      else s.addShape(pres.shapes.RECTANGLE, { x: x + d / 2 - 0.04, y: yy + 0.18, w: 0.08, h: rh - 0.36, fill: { color: col }, line: { color: col, width: 0 } });
      const hx = x + d + 0.3;
      if (linesOf(it.head, S.card_head, headW) > 2) warn.push(`縦の並びの頭が2行を超える見込み（短く）：${where()}の「${it.head}」`);
      T(s, it.head, { x: hx, y: yy, w: headW, h: rh, fontSize: S.card_head, bold: true, color: col, valign: "middle" });
      if (it.body) {
        if (bodyH(it.body, S.body, bw) > rh - 0.1) warn.push(`縦の並びの説明が行に入らない見込み（rowHを大きくするか、字を短く）：${where()}の「${it.head}」`);
        T(s, bodyText(it.body), { x: bx, y: yy, w: bw, h: rh, fontSize: S.body, valign: "middle", paraSpaceAfter: 3 });
      }
    }
  }
  // 問いと答え（よくある質問・想定問答）。item：{ q, a }。4つ以上は2列（cols で替えられる）。6つまで
  function qa(s, items, { x = M, y, w = CW, cols, rowH } = {}) {
    const k = cols || (items.length >= 4 ? 2 : 1), rows = Math.ceil(items.length / k);
    if (items.length > 6 || (k === 1 && items.length > 4)) warn.push(`問いと答えが${items.length}つ（1列なら4つ、2列なら6つまで。多い時は2枚に）：${where()}`);
    const gap = 0.4, cw = (w - gap * (k - 1)) / k, rh = rowH || Math.min(1.7, (AREA.bottom - y) / rows);
    place(x, y, w, y + rh * rows, "問いと答え");
    const letter = (t, lx, ly, fill, color) => {
      s.addShape(pres.shapes.OVAL, { x: lx, y: ly, w: 0.42, h: 0.42, fill: { color: fill }, line: { color: fill, width: 0 } });
      T(s, t, { x: lx, y: ly, w: 0.42, h: 0.42, fontSize: 14, bold: true, color, align: "center", valign: "middle" });
    };
    items.forEach((it, i) => {
      const cx = x + (i % k) * (cw + gap), yy = y + Math.floor(i / k) * rh, tw = cw - 0.6;
      if (Math.floor(i / k) > 0) s.addShape(pres.shapes.LINE, { x: cx, y: yy - 0.02, w: cw, h: 0, line: { color: c.line, width: 0.75 } });
      const qn = Math.min(2, linesOf(it.q, S.card_head, tw)), qh = qn * S.card_head * 1.25 / 72 + 0.08;
      if (linesOf(it.q, S.card_head, tw) > 2) warn.push(`問いが2行を超える見込み（短く）：${where()}の「${String(it.q).slice(0, 12)}」`);
      letter("Q", cx, yy + 0.12, c.accent, "FFFFFF");
      T(s, it.q, { x: cx + 0.6, y: yy + 0.1, w: tw, h: Math.max(0.46, qh), fontSize: S.card_head, bold: true, color: HD, valign: "middle" });
      const ay = yy + 0.12 + Math.max(0.46, qh) + 0.06, ah = yy + rh - ay - 0.1;
      letter("A", cx, ay, c.accent_pale, c.accent);
      if (bodyH(it.a, S.body, tw) > ah + 0.05) warn.push(`答えが枠に入らない見込み（rowHを大きくするか、字を短く）：${where()}の「${String(it.q).slice(0, 12)}」`);
      T(s, bodyText(it.a), { x: cx + 0.6, y: ay + 0.04, w: tw, h: ah, fontSize: S.body, paraSpaceAfter: 3 });
    });
  }
  // 大きな一文と、その根拠（2〜4つ）。言いたいことが1文で、数字のグラフが無いページ（方針・結論・考え方）。
  // 結びの1枚（closing）と違い、本文のページの中に置く。points：[{ head, body }]
  //   中身（文と根拠）が場所より短い時は、上下の空きを分けて真ん中より少し上に置き、根拠は字の長さに合わせた薄い地の箱に入れる
  //   （17版で、根拠の字が短いと下半分が空いた）
  function statement(s, { text, points = [], y, h, tone: tn = "accent" } = {}) {
    const [col] = tone(tn), pt = Math.round(S.heading * 1.15), tw = CW - 0.45;
    const n = linesOf(text, pt, tw), th = n * pt * 1.3 / 72 + 0.1;
    if (n > 3) warn.push(`大きな一文が3行を超える見込み（短くする）：${where()}`);
    if (points.length && (points.length < 2 || points.length > 4)) warn.push(`大きな一文の根拠が${points.length}つ（2〜4つ）：${where()}`);
    talkWarn("大きな一文の根拠", points, where());
    const bottom = h ? y + h : AREA.bottom, gap0 = 0.4, pw0 = points.length ? (CW - gap0 * (points.length - 1)) / points.length : CW;
    const bodyNeed = points.length ? 0.6 + Math.max(...points.map((p) => (p.body ? bodyH(p.body, S.body, pw0 - 0.4) : 0))) + 0.4 : 0;
    const need = th + (points.length ? 0.45 + bodyNeed : 0), spare = bottom - y - need;
    const top = y;
    if (spare > 0.3) y += spare * 0.4;
    const y2 = y + th + 0.45;
    place(M, top, CW, points.length ? bottom : y + th, "大きな一文");
    s.addShape(pres.shapes.RECTANGLE, { x: M, y: y + 0.05, w: 0.09, h: th - 0.1, fill: { color: col }, line: { color: col, width: 0 } });
    T(s, text, { x: M + 0.35, y, w: tw, h: th, fontSize: pt, bold: true, color: HD, valign: "middle", fontFace: HF });
    if (!points.length) return;
    const gap = gap0, pw = pw0, ph = Math.min(bottom - y2, bodyNeed);
    if (bottom - y2 < bodyNeed - 0.1) warn.push(`大きな一文の根拠の字が入らない見込み（文か根拠を短く）：${where()}`);
    points.forEach((p, i) => {
      const px = M + i * (pw + gap);
      panel(s, px, y2, pw, ph, c.pale);
      numCircle(s, i + 1, px + 0.2, y2 + 0.18, 0.42, col, 13);
      if (linesOf(p.head, S.card_head, pw - 0.85) > 2) warn.push(`大きな一文の根拠の頭が2行を超える見込み：${where()}の「${p.head}」`);
      T(s, p.head, { x: px + 0.72, y: y2 + 0.15, w: pw - 0.9, h: 0.48, fontSize: S.card_head, bold: true, color: col, valign: "middle" });
      if (p.body) T(s, bodyText(p.body), { x: px + 0.2, y: y2 + 0.75, w: pw - 0.4, h: ph - 0.85, fontSize: S.body, paraSpaceAfter: 3 });
    });
  }
  // 下の帯の一言（示唆・気を付けること）
  async function callout(s, { label, text, tone: tn = "accent", icon, y = 5.6, h = 1.0, x = M, w = CW }) {
    const [col, pale] = tone(tn);
    place(x, y, w, y + h, "示唆の帯");
    // shape.callout: solid＝濃い地（base の帯は見出しの色、ほかはその色）に白い字、左に強調の色の縦線。ラベルは上の行に小さく（紙面のデザイン、12/10）
    if (SH.callout === "solid") {
      const bg = tn === "base" || tn === "plain" ? c.base : col;
      s.addShape(pres.shapes.RECTANGLE, { x, y, w, h, fill: { color: bg }, line: { color: bg, width: 0 } });
      s.addShape(pres.shapes.RECTANGLE, { x, y, w: 0.08, h, fill: { color: c.accent }, line: { color: c.accent, width: 0 } });
      if (label) T(s, label, { x: x + 0.35, y: y + 0.12, w: w - 0.6, h: 0.32, fontSize: S.note + 1, bold: true, color: c.accent_light, valign: "middle" });
      T(s, text, { x: x + 0.35, y: y + (label ? 0.42 : 0.1), w: w - 0.6, h: h - (label ? 0.52 : 0.2), fontSize: S.card_head, bold: true, color: "FFFFFF", valign: "middle" });
      return;
    }
    panel(s, x, y, w, h, pale);
    let tx = x + 0.2;
    if (icon) { await iconCircle(s, ICON[icon], x + 0.2, y + (h - 0.6) / 2, 0.6); tx = x + 1.0; }
    T(s, [...(label ? [{ text: label + "：", options: { bold: true, color: col } }] : []), { text }], { x: tx, y, w: x + w - 0.2 - tx, h, fontSize: 14, valign: "middle" });
  }
  // 表。cell は文字か { text, tone, bold, align }。numberCols の列は右寄せ。highlightRows の行は強調の地色。
  //   highlightCols の列（推す案・今期など）は、頭を強調の色にし、列の地を強調の地色に
  // 先頭の列の形（table.first_col）：bold＝太字（既定）、shade＝太字に薄い地色（行の名前の列を見分けやすく）
  const FC = cfg.table?.first_col || "bold";
  //   title を渡すと表の上に小さな題を置き、表はその下（0.45下げる）。2つの表を並べる時は、それぞれに題を
  function table(s, { header, rows, x = M, y, w = CW, colW, rowH = 0.48, fontSize = S.body, numberCols = [], highlightRows = [], highlightCols = [], title }) {
    if (title) { T(s, title, { x, y, w, h: 0.4, fontSize: 14, bold: true, color: HD, valign: "middle" }); y += 0.45; }
    const cell = (v, r, ci) => {
      const o = typeof v === "object" && v !== null ? v : { text: String(v) };
      const opt = { align: o.align || (numberCols.includes(ci) ? "right" : "left"), bold: o.bold ?? (ci === 0 || highlightCols.includes(ci)) };
      if (o.tone) { opt.color = tone(o.tone)[0]; opt.bold = true; }
      // table.highlight: text＝強調の行・列は地を塗らず、字を強調の色の太字に（12/10）
      if ((highlightRows.includes(r) || highlightCols.includes(ci)) && cfg.table?.highlight === "text") { opt.color = c.accent; opt.bold = true; }
      else if (highlightRows.includes(r) || highlightCols.includes(ci)) opt.fill = { color: c.accent_pale };
      else if (FC === "shade" && ci === 0) opt.fill = { color: c.pale };
      else if (TS === "zebra" && r % 2 === 1) opt.fill = { color: c.pale };
      return TD(o.text, opt);
    };
    if (highlightCols.length > 1) warn.push(`表の強調の列が${highlightCols.length}つ（1つまで）：${where()}`);
    const headCell = (h, ci) => (!highlightCols.includes(ci) ? TH(h)
      : TS === "minimal" ? TH(h, { color: c.accent, border: [NONE, NONE, ln(1.75, c.accent), NONE] })
      : cfg.table?.highlight === "text" ? TH(h, { color: c.accent })
      : TH(h, { color: "FFFFFF", fill: { color: c.accent } }));
    if (!asKind) tableHeads[slideNo] = header.join("｜");
    if (colW && Math.abs(colW.reduce((a, b) => a + b, 0) - w) > 0.05) warn.push(`表の列の幅の合計（${colW.reduce((a, b) => a + b, 0).toFixed(2)}）が表の幅（${w.toFixed(2)}）と合わない：${where()}`);
    if (colW && colW.length !== header.length) warn.push(`表の列の幅の数（${colW.length}）が見出しの列の数（${header.length}）と合わない：${where()}`);
    if (rows.length > 8) warn.push(`表が${rows.length}行（8行まで。多い時は2枚に分け、2枚目の見出しもその中身の結論にする）：${where()}`);
    const data = [header.map((h, ci) => headCell(h, ci)), ...rows.map((row, r) => row.map((v, ci) => cell(v, r, ci)))];
    // 表の高さの見込み：字が列の幅で折れて行が伸びる分も見る（セルの左右の余白0.2、行の高さ1.2倍）
    const cws = colW || header.map(() => w / header.length);
    const rowHOf = (row) => Math.max(rowH, ...row.map((v, ci) => { const t = typeof v === "object" && v !== null ? v.text : v; return linesOf(t ?? "", fontSize, Math.max(0.3, cws[ci] - 0.2)) * fontSize * 1.2 / 72 + 0.1; }));
    place(x, y, w, y + rowHOf(header) + rows.reduce((a, r) => a + rowHOf(r), 0), "表");
    s.addTable(data, tableOpts(x, y, w, colW, { rowH, fontSize }));
  }
  // 棒グラフ（1系列）。highlight の番号だけ強調の色、forecast は薄い強調の色、残りは灰。
  // title を渡すと、渡した y・h の中の上に題を置き、グラフはその下（題の分0.45を引く）
  // target：{ value, label } で目安・目標の横の点線（縦棒だけ）。label は「目安 15%」のように短く。線の名前はグラフの右上に出る。
  //   線と値の字が重ならないよう、target がある時は値を棒の中の下に白で書く
  function bar(s, { labels, values, highlight = [values.length - 1], forecast = [], horizontal = false, x = M, y, w, h, format, min, max, title, target }) {
    mark("棒");
    if (y != null && h != null) { asKind = "棒"; try { place(x, y, w, y + h, "棒グラフ"); } finally { asKind = null; } }
    if (title) { T(s, title, { x, y, w, h: 0.35, bold: true }); y += 0.45; h -= 0.45; }
    const colors = labels.map((_, i) => (highlight.includes(i) ? c.accent : forecast.includes(i) ? c.accent_light : MUTED));
    format = format || autoFormat(values);
    if (!horizontal && crowded(values, format, w - 0.4, values.length)) warn.push(`棒が${values.length}本で、値の字が隣と重なる見込み（棒を減らすか、横棒にするか、単位を大きくして字を短く）：${where()}`);
    const opts = {
      x, y, w, h, barDir: horizontal ? "bar" : "col", ...chartBase(), chartColors: colors, dataLabelPosition: "outEnd",
      ...(horizontal ? { catAxisOrientation: "maxMin", barGapWidthPct: 45 } : {}),
      ...(format ? { dataLabelFormatCode: format } : {}), ...(min != null ? { valAxisMinVal: min } : {}), ...(max != null ? { valAxisMaxVal: max } : {}),
    };
    if (target && horizontal) warn.push(`目安の線（target）は縦棒だけ。横棒では描かない（note に目安を書く）：${where()}`);
    if (!target || horizontal) { s.addChart(pres.charts.BAR, [{ name: title || "値", labels, values }], opts); return; }
    if (max == null && target.value > Math.max(...values)) warn.push(`目安の線が棒より上にある。max を目安より大きく渡す：${where()}`);
    s.addChart([
      { type: pres.charts.BAR, data: [{ name: title || "値", labels, values }], options: { barDir: "col", chartColors: colors, barGapWidthPct: ch.bar_gap, dataLabelPosition: "inBase", dataLabelColor: "FFFFFF" } },
      { type: pres.charts.LINE, data: [{ name: target.label || "目安", labels, values: labels.map(() => target.value) }], options: { chartColors: [HD], lineSize: 2, lineDash: "dash", lineDataSymbol: "none", showValue: false } },
    ], opts);
    const tl = target.label || "目安";
    T(s, [{ text: "- - ", options: { color: HD, bold: true } }, { text: tl, options: { color: HD, bold: true } }], { x: x + w - textW(tl, 12) - 0.6, y: y - 0.02, w: textW(tl, 12) + 0.6, h: 0.28, fontSize: 12, align: "right" });
  }
  // 棒グラフ（2系列の前後の比べ）。前＝灰、後＝強調の色
  function bars(s, { labels, series, x = M, y, w, h, format, max, title }) {
    mark("前後の2本");
    if (y != null && h != null) { asKind = "前後の2本"; try { place(x, y, w, y + h, "前後の2本"); } finally { asKind = null; } }
    if (title) { T(s, title, { x, y, w, h: 0.35, bold: true }); y += 0.45; h -= 0.45; }
    format = format || autoFormat(series.flatMap((sr) => sr.values));
    if (crowded(series.flatMap((sr) => sr.values), format, w - 0.4, labels.length * series.length)) warn.push(`前後の2本の棒が多く、値の字が隣と重なる見込み（項目を減らすか、単位を大きくして字を短く）：${where()}`);
    s.addChart(pres.charts.BAR, series.map((sr) => ({ name: sr.name, labels, values: sr.values })), {
      x, y, w, h, barDir: "col", ...chartBase(), barGapWidthPct: 55, chartColors: [MUTED, c.accent], dataLabelPosition: "outEnd",
      showLegend: true, legendPos: "t", ...(format ? { dataLabelFormatCode: format } : {}), ...(max != null ? { valAxisMaxVal: max } : {}),
    });
  }
  // 100%の積み上げ。強調したい系列を先頭に（下に積まれる）
  function stacked(s, { labels, series, x = M, y, w, h, title }) {
    mark("100%の積み上げ");
    if (y != null && h != null) { asKind = "100%の積み上げ"; try { place(x, y, w, y + h, "100%の積み上げ"); } finally { asKind = null; } }
    if (title) { T(s, title, { x, y, w, h: 0.35, bold: true }); y += 0.45; h -= 0.45; }
    s.addChart(pres.charts.BAR, series.map((sr) => ({ name: sr.name, labels, values: sr.values })), {
      x, y, w, h, barDir: "col", barGrouping: "percentStacked", ...chartBase(), barGapWidthPct: 70,
      chartColors: [c.accent, c.accent_light, ...MUTED_STEPS, c.line].slice(0, series.length), dataLabelPosition: "ctr", dataLabelColor: "FFFFFF", showLegend: true, legendPos: "b",
    });
  }


  // ───────── 表とグラフの種類（11/5に足した）
  // 折れ線（推移。点が多い・2〜4本の線を同じ時間で比べる）。highlight の番号の線だけ強調の色、ほかは灰。点が8つまでなら値を書く
  function line(s, { labels, series, highlight = 0, x = M, y, w, h, title, format, min, max }) {
    if (title) { T(s, title, { x, y, w, h: 0.35, bold: true }); y += 0.45; h -= 0.45; }
    if (series.length > 4) warn.push(`折れ線が${series.length}本（4本まで。強調の1本のほかは灰になり、見分けられない）：${where()}`);
    format = format || autoFormat(series.flatMap((sr) => sr.values));
    const greys = [MUTED, ...MUTED_STEPS];
    const colors = series.map((_, i) => (i === highlight ? c.accent : greys[Math.min(i - (i > highlight ? 1 : 0), greys.length - 1)]));
    const showValue = ch.show_values && labels.length <= 8;
    place(x, y, w, y + h, "折れ線");
    s.addChart(pres.charts.LINE, series.map((sr) => ({ name: sr.name, labels, values: sr.values })), {
      x, y, w, h, ...chartBase(), chartColors: colors, lineSize: 2.5, lineDataSymbol: "circle", lineDataSymbolSize: 7,
      showValue, dataLabelPosition: "t", showLegend: series.length > 1, legendPos: "t",
      valAxisHidden: showValue ? ch.hide_value_axis : false, valGridLine: showValue && !ch.gridlines ? { style: "none" } : { color: c.line, size: 0.5 },
      ...(format ? { dataLabelFormatCode: format, valAxisLabelFormatCode: format } : {}), ...(min != null ? { valAxisMinVal: min } : {}), ...(max != null ? { valAxisMaxVal: max } : {}),
    });
  }
  // ドーナツ（構成比。合計を1つの輪に、6つまで）。highlight の番号だけ強調の色、ほかは灰の段。真ん中に合計などの大きな字、右に凡例と割合
  function donut(s, { items, highlight = [0], center, x = M, y, w, h, title, unit = "", ring = false }) {
    if (title) { T(s, title, { x, y, w, h: 0.35, bold: true, ...(ring ? { align: "center" } : {}) }); y += 0.45; h -= 0.45; }
    // ring＝強調の1つだけを強調の色の弧にし、残りは線の色の輪。凡例は置かず、真ん中に大きな値と名前（割合が1つの時。12/10）
    if (ring) {
      const d = Math.min(h, w), cx = x + (w - d) / 2, cy = y + (h - d) / 2;
      place(x, y, w, y + h, "ドーナツ");
      s.addChart(pres.charts.DOUGHNUT, [{ name: title || "内訳", labels: items.map((it) => it.label), values: items.map((it) => it.value) }], {
        x: cx, y: cy, w: d, h: d, holeSize: 82, chartColors: items.map((_, i) => (highlight.includes(i) ? c.accent : c.line)), showLegend: false, showValue: false, showPercent: false, showLabel: false,
        dataBorder: { pt: 0, color: PG }, firstSliceAng: 0,
      });
      if (center) T(s, [{ text: String(center.value), options: { fontSize: Math.round(d * 9), bold: true, color: c.accent, breakLine: true } }, { text: center.label || "", options: { fontSize: S.body, bold: true, color: HD } }],
        { x: cx + d * 0.18, y: cy + d * 0.25, w: d * 0.64, h: d * 0.5, align: "center", valign: "middle" });
      return;
    }
    if (items.length > 6) warn.push(`ドーナツが${items.length}つに分かれる（6つまで。小さいものは「その他」にまとめる）：${where()}`);
    const greys = [MUTED, ...MUTED_STEPS, c.line, mixHex(c.muted, PG, 0.5)];
    let g = 0;
    const colors = items.map((_, i) => (highlight.includes(i) ? c.accent : greys[Math.min(g++, greys.length - 1)]));
    const total = items.reduce((a, it) => a + it.value, 0);
    const d = Math.min(h, w * 0.5), cx = x, cy = y + (h - d) / 2;
    place(x, y, w, y + h, "ドーナツ");
    s.addChart(pres.charts.DOUGHNUT, [{ name: title || "内訳", labels: items.map((it) => it.label), values: items.map((it) => it.value) }], {
      x: cx, y: cy, w: d, h: d, holeSize: 62, chartColors: colors, showLegend: false, showValue: false, showPercent: false, showLabel: false,
      dataBorder: { pt: 1.5, color: PG }, firstSliceAng: 0,
    });
    if (center) {
      T(s, [{ text: String(center.value), options: { fontSize: Math.round(d * 7), bold: true, color: HD, breakLine: true } }, { text: center.label || "", options: { fontSize: 11, color: c.sub } }],
        { x: cx + d * 0.2, y: cy + d * 0.3, w: d * 0.6, h: d * 0.4, align: "center", valign: "middle" });
    }
    // 右の凡例：色の四角・名前・割合（と値）。値の列の幅は、いちばん長い「割合　値」に合わせる（「55,000 万円」が折れた、16版）
    const vtext = (it) => `${total ? Math.round((it.value / total) * 1000) / 10 : 0}%　${Number(it.value).toLocaleString("en-US")}${unit}`;
    const vw = Math.max(1.6, ...items.map((it) => textW(vtext(it), 12) + 0.25));
    const lx = cx + d + 0.35, lw = x + w - lx, rh = Math.min(0.55, (h - 0.1) / items.length), ly0 = y + (h - rh * items.length) / 2;
    items.forEach((it, i) => {
      const ly = ly0 + i * rh, pct = total ? Math.round((it.value / total) * 1000) / 10 : 0;
      s.addShape(pres.shapes.RECTANGLE, { x: lx, y: ly + rh / 2 - 0.09, w: 0.18, h: 0.18, fill: { color: colors[i] }, line: { color: colors[i], width: 0 } });
      const hi = highlight.includes(i);
      T(s, it.label, { x: lx + 0.3, y: ly, w: lw - 0.3 - vw, h: rh, valign: "middle", bold: hi, color: hi ? HD : c.text });
      T(s, [{ text: `${pct}%`, options: { bold: true, color: hi ? c.accent : c.text } }, { text: it.value != null ? `　${Number(it.value).toLocaleString("en-US")}${unit}` : "", options: { fontSize: 11, color: c.sub } }],
        { x: x + w - vw, y: ly, w: vw, h: rh, align: "right", valign: "middle" });
      if (textW(it.label, S.body) > lw - 0.3 - vw) warn.push(`ドーナツの凡例の名前「${it.label}」が長い（短くするか、wを広げる）：${where()}`);
    });
  }
  // 散布図・2×2の象限（2つの物差しでの位置づけ。リスクの起こりやすさと影響のリスクマップも）。point：{ label, x, y, tone, key }。key の点だけ強調の色と太字
  //   quadrants：["左上", "右上", "左下", "右下"] の名前を渡すと、split（{ x, y }。既定は物差しの真ん中）で4つに分けて隅に名前を書く
  //   同じ場所の点（1〜5の段階の点数で重なる時）は1つの点にまとめ、名前を「R4・R10・R12」のようにつなぐ
  //   focus：強調の色で書く象限の番号（既定0＝左上。右上が「最優先」なら1）
  function scatter(s, { points: raw, xLabel, yLabel, xMin, xMax, yMin, yMax, quadrants, focus = 0, split: sp, x = M, y, w = CW, h, title, xUnit = "", yUnit = "" }) {
    if (title) { T(s, title, { x, y, w, h: 0.35, bold: true }); y += 0.45; h -= 0.45; }
    if (raw.length > 16) warn.push(`散布図の点が${raw.length}つ（16まで。名前が重なる）：${where()}`);
    const byPos = new Map();
    raw.forEach((p) => {
      const k = `${p.x},${p.y}`, g = byPos.get(k);
      if (!g) byPos.set(k, { ...p });
      else { g.label = `${g.label}・${p.label}`; g.key = g.key || p.key; if (g.tone == null) g.tone = p.tone; }
    });
    const points = [...byPos.values()];
    const xs = points.map((p) => p.x), ys = points.map((p) => p.y);
    const pad = (a, b) => (b - a || 1) * 0.12;
    const x0 = xMin ?? Math.min(...xs) - pad(Math.min(...xs), Math.max(...xs)), x1 = xMax ?? Math.max(...xs) + pad(Math.min(...xs), Math.max(...xs));
    const y0 = yMin ?? Math.min(...ys) - pad(Math.min(...ys), Math.max(...ys)), y1 = yMax ?? Math.max(...ys) + pad(Math.min(...ys), Math.max(...ys));
    // 縦の物差しの名前は、縦の線の上に横書きで置く（縦書きは象限の名前と重なった）
    const px = x + 0.25, py = y + 0.35, pw = w - 0.35, ph = h - 0.8;
    const X = (v) => px + ((v - x0) / (x1 - x0)) * pw, Y = (v) => py + ph - ((v - y0) / (y1 - y0)) * ph;
    place(x, y, w, y + h, "散布図");
    // 物差しの線と名前（左下から右へ・上へ矢印）
    s.addShape(pres.shapes.LINE, { x: px, y: py + ph, w: pw, h: 0, line: { color: c.sub, width: 1, endArrowType: "triangle" } });
    s.addShape(pres.shapes.LINE, { x: px, y: py, w: 0, h: ph, line: { color: c.sub, width: 1, beginArrowType: "triangle" } });
    T(s, xLabel || "", { x: px, y: py + ph + 0.08, w: pw, h: 0.3, fontSize: 12, color: c.sub, align: "right", bold: true });
    T(s, yLabel || "", { x: px - 0.1, y: y, w: 3.0, h: 0.3, fontSize: 12, color: c.sub, bold: true, valign: "middle" });
    // 名前を置けない所（象限の名前の字・点）を覚えておき、名前の置き場をそこに掛からない所から選ぶ
    const busy = [];
    const hit = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
    if (quadrants) {
      const sx = X(sp?.x ?? (x0 + x1) / 2), sy = Y(sp?.y ?? (y0 + y1) / 2);
      s.addShape(pres.shapes.LINE, { x: sx, y: py, w: 0, h: ph, line: { color: c.line, width: 1.25, dashType: "dash" } });
      s.addShape(pres.shapes.LINE, { x: px, y: sy, w: pw, h: 0, line: { color: c.line, width: 1.25, dashType: "dash" } });
      const qw = 2.6, qh = 0.32;
      [[px + 0.1, py + 0.05, "left"], [px + pw - qw - 0.1, py + 0.05, "right"], [px + 0.1, py + ph - qh - 0.08, "left"], [px + pw - qw - 0.1, py + ph - qh - 0.08, "right"]]
        .forEach(([qx, qy, al], i) => {
          if (!quadrants[i]) return;
          T(s, quadrants[i], { x: qx, y: qy, w: qw, h: qh, fontSize: 13, bold: true, color: i === focus ? c.accent : c.sub, align: al, valign: "middle" });
          const tw = Math.min(qw, textW(quadrants[i], 13) * 1.1 + 0.1);
          busy.push({ x: al === "left" ? qx : qx + qw - tw, y: qy, w: tw, h: qh });
        });
    }
    const dots = points.map((p) => { const d = p.key ? 0.26 : 0.2; return { p, d, cx: X(p.x), cy: Y(p.y) }; });
    dots.forEach(({ cx, cy, d }) => busy.push({ x: cx - d / 2 - 0.03, y: cy - d / 2 - 0.03, w: d + 0.06, h: d + 0.06 }));
    dots.forEach(({ p, d, cx, cy }) => {
      const col = p.key ? c.accent : p.tone != null ? tone(p.tone)[0] : MUTED;
      s.addShape(pres.shapes.OVAL, { x: cx - d / 2, y: cy - d / 2, w: d, h: d, fill: { color: col }, line: { color: PG, width: 1 } });
    });
    // 名前の置き場の候補：右・左・上・下・右上・右下・左上・左下。結論に関わる点（key）から先に、枠の中で、点・ほかの名前・象限の名前に
    // 掛からない最初の候補を選ぶ。どこも掛かる時は掛かりの一番小さい所に置き、注意を出す（17版で名前どうし・象限の名前と重なった）
    const box = (lx, ly, lw) => ({ x: lx, y: ly, w: lw, h: 0.28 });
    const order = [...dots].sort((a, b) => (b.p.key ? 1 : 0) - (a.p.key ? 1 : 0));
    order.forEach(({ p, d, cx, cy }) => {
      const lw = textW(p.label, 12) * 1.2 + 0.2, r = d / 2 + 0.06; // まとめた名前（R4・R10・R12）が折れないよう広めに
      const cands = [
        [box(cx + r, cy - 0.14, lw), "left"], [box(cx - r - lw, cy - 0.14, lw), "right"],
        [box(cx - lw / 2, cy - r - 0.28, lw), "center"], [box(cx - lw / 2, cy + r, lw), "center"],
        [box(cx + r - 0.05, cy - r - 0.24, lw), "left"], [box(cx + r - 0.05, cy + r - 0.04, lw), "left"],
        [box(cx - r - lw + 0.05, cy - r - 0.24, lw), "right"], [box(cx - r - lw + 0.05, cy + r - 0.04, lw), "right"],
      ];
      const inside = (b) => b.x >= x - 0.05 && b.x + b.w <= x + w + 0.05 && b.y >= py - 0.1 && b.y + b.h <= py + ph + 0.05;
      const mine = (o) => Math.abs(o.x + o.w / 2 - cx) < 0.01 && Math.abs(o.y + o.h / 2 - cy) < 0.01;
      const cost = (b) => busy.reduce((a, o) => a + (mine(o) ? 0 : hit(b, o)), 0) + (inside(b) ? 0 : 10);
      let best = cands[0], bc = Infinity;
      for (const cd of cands) { const k = cost(cd[0]); if (k < bc - 1e-9) { best = cd; bc = k; } if (k === 0) break; }
      if (bc > 0.005) warn.push(`散布図の点の名前「${p.label}」がほかの名前・点・象限の名前に掛かる見込み（名前を短くするか、番号にして脚注か右の表で説明する）：${where()}`);
      const [b, al] = best;
      busy.push(b);
      // 字の枠は、置き場（0.28）の上下に0.06ずつ広げて描く（12ptの1行に要る高さ。狭いと字があふれる扱いになる）
      T(s, p.label, { x: b.x, y: b.y - 0.06, w: b.w, h: b.h + 0.12, fontSize: 12, bold: !!p.key, color: p.key ? HD : c.text, align: al, valign: "middle", margin: 0 });
    });
  }
  // 案の比べ表（○△×）。options：["案A", "案B", "案C"]、rows：[{ name, marks: ["◎", "○", "△"], note }]、recommend：推す案の番号（その列に地色）
  //   印は ◎・○ が良い（緑）、△ が注意、× が悪い。印の代わりに短い字（「3か月」など）も書ける
  function compare(s, { options, rows, recommend, x = M, y, w = CW, nameW = 2.6, noteW = 0, rowH = 0.6 }) {
    if (rows.length > 7) warn.push(`比べ表が${rows.length}行（7行まで）：${where()}`);
    if (options.length > 5) warn.push(`比べ表の案が${options.length}つ（5つまで）：${where()}`);
    const ow = (w - nameW - noteW) / options.length;
    const markTone = (m) => (/^[◎○〇]$/.test(m) ? "good" : /^△$/.test(m) ? "caution" : /^[×✕]$/.test(m) ? "bad" : null);
    const head = [TH("観点", { align: "left" }), ...options.map((o, i) => TH(o, i === recommend ? { fill: { color: c.accent }, color: "FFFFFF" } : {})), ...(noteW ? [TH("補足", { align: "left" })] : [])];
    const body = rows.map((r, ri) => [
      TD(r.name, { bold: true, ...(TS === "zebra" && ri % 2 ? { fill: { color: c.pale } } : {}) }),
      ...r.marks.map((m, i) => {
        const tn = markTone(m), big = !!tn;
        return TD(m, { align: "center", bold: true, fontSize: big ? 20 : S.body, color: tn ? tone(tn)[0] : c.text, ...(i === recommend ? { fill: { color: c.accent_pale } } : TS === "zebra" && ri % 2 ? { fill: { color: c.pale } } : {}) });
      }),
      ...(noteW ? [TD(r.note || "", { fontSize: 12, color: c.sub })] : []),
    ]);
    if (rows.some((r) => r.marks.length !== options.length)) warn.push(`比べ表の印の数が案の数と合わない行がある：${where()}`);
    place(x, y, w, y + rowH * (rows.length + 1), "比べ表");
    s.addTable([head, ...body], tableOpts(x, y, w, [nameW, ...options.map(() => ow), ...(noteW ? [noteW] : [])], { rowH }));
  }
  // 達成率のバー（目標に対する実績・進み具合）。item：{ label, value, target, max（既定100）, unit（既定"%"）, text（右の字を替える時） }
  //   target があれば、届いた行は緑・届かない行は赤、目標の所に縦の線。target が無ければ強調の色
  function progress(s, items, { x = M, y, w = CW, rowH = 0.75, labelW = 3.0, valueW = 2.6, above = false } = {}) {
    if (items.length > 6) warn.push(`達成率のバーが${items.length}本（6本まで）：${where()}`);
    // above＝名前を棒の上に置き、棒は幅いっぱい、値は棒の右に大きく（item の tone の色。無ければ強調の色）。少ない本数の比べに（12/10）
    if (above) {
      const vw = 1.1, bw = w - vw - 0.15;
      place(x, y, w, y + rowH * items.length, "達成率のバー");
      items.forEach((it, i) => {
        const yy = y + i * rowH, max = it.max ?? 100, [col] = it.tone ? tone(it.tone) : [c.accent], bh = 0.3;
        T(s, it.label, { x, y: yy, w: bw, h: 0.3, fontSize: S.body - 1, color: c.text, valign: "bottom" });
        const fw = Math.max(0, Math.min(1, it.value / max)) * bw;
        if (fw > 0) s.addShape(pres.shapes.RECTANGLE, { x, y: yy + 0.36, w: fw, h: bh, fill: { color: col }, line: { color: col, width: 0 } });
        T(s, it.text || `${it.value}${it.unit ?? "%"}`, { x: x + fw + 0.12, y: yy + 0.26, w: vw + bw - fw, h: 0.5, fontSize: S.card_head + 4, bold: true, color: col, valign: "middle", ...NF });
      });
      return;
    }
    const bx = x + labelW, bw = w - labelW - valueW - 0.2;
    place(x, y, w, y + rowH * items.length, "達成率のバー");
    items.forEach((it, i) => {
      const yy = y + i * rowH, max = it.max ?? 100, unit = it.unit ?? "%", bh = Math.min(0.32, rowH * 0.45), by = yy + (rowH - bh) / 2;
      const col = it.target == null ? c.accent : it.value >= it.target ? c.good : c.bad;
      T(s, it.label, { x, y: yy, w: labelW - 0.15, h: rowH, valign: "middle", bold: true });
      s.addShape(pres.shapes.RECTANGLE, { x: bx, y: by, w: bw, h: bh, fill: { color: c.pale }, line: { color: c.line, width: 0.5 } });
      const fw = Math.max(0, Math.min(1, it.value / max)) * bw;
      if (fw > 0) s.addShape(pres.shapes.RECTANGLE, { x: bx, y: by, w: fw, h: bh, fill: { color: col }, line: { color: col, width: 0 } });
      if (it.target != null) {
        const tx = bx + Math.max(0, Math.min(1, it.target / max)) * bw;
        s.addShape(pres.shapes.LINE, { x: tx, y: by - 0.1, w: 0, h: bh + 0.2, line: { color: HD, width: 2 } });
      }
      const txt = it.text || `${it.value}${unit}${it.target != null ? `（目標 ${it.target}${unit}）` : ""}`;
      T(s, txt, { x: bx + bw + 0.2, y: yy, w: valueW, h: rowH, valign: "middle", bold: true, color: it.target == null ? c.text : col });
    });
  }

  // お願いの表：誰に・何を・いつまで。期限の列は強調の色。row：{ who, what, when, key }（key は一番大事な行で、地色を付ける）
  function asks(s, rows, { header = ["お願いする相手", "お願いしたいこと", "期限"], x = M, y, w = CW, colW, rowH = 0.5 } = {}) {
    if (rows.length > 8) warn.push(`お願いの表が${rows.length}行（8行まで。多い時は相手ごとに2枚に）：${where()}`);
    const cw = colW || [2.6, w - 2.6 - 2.0, 2.0];
    asKind = "お願いの表";
    try { table(s, {
      header, x, y, w, colW: cw, rowH,
      rows: rows.map((r) => [r.who, { text: r.what, bold: false }, { text: r.when, tone: "accent" }]),
      highlightRows: rows.map((r, i) => (r.key ? i : -1)).filter((i) => i >= 0),
    }); } finally { asKind = null; }
  }
  // 左から右へ対になる2列（懸念→対策、課題→手当て、今→これから）。row：{ left, right }
  function pairs(s, rows, { labels = ["懸念", "対策"], tones = ["caution", "accent"], x = M, y, w = CW, rowH = 0.75, gap = 0.12 } = {}) {
    if (rows.length > 6) warn.push(`対の2列が${rows.length}行（6行まで。多い時は表か2枚に）：${where()}`);
    const aw = 0.6, lw = (w - aw) * 0.42, rw = w - aw - lw, [lc, lp] = tone(tones[0]), [rc, rp] = tone(tones[1]);
    overBottom(y + 0.45 + rows.length * (rowH + gap) - gap, "対の2列", x, y, w);
    T(s, labels[0], { x, y, w: lw, h: 0.35, bold: true, color: lc, valign: "middle" });
    T(s, labels[1], { x: x + lw + aw, y, w: rw, h: 0.35, bold: true, color: rc, valign: "middle" });
    rows.forEach((r, i) => {
      const yy = y + 0.45 + i * (rowH + gap);
      [[r.left, lw, x, lp, true], [r.right, rw, x + lw + aw, rp, false]].forEach(([t, bw, bx, fill, bold]) => {
        if (linesOf(t, 13, bw - 0.3) * 13 * 1.2 / 72 > rowH - 0.1) warn.push(`対の2列の字が枠に入らない見込み（rowHを大きくするか、字を短く）：${where()}の「${String(t).slice(0, 12)}」`);
        panel(s, bx, yy, bw, rowH, fill);
        T(s, t, { x: bx + 0.15, y: yy, w: bw - 0.3, h: rowH, fontSize: 13, bold, valign: "middle" });
      });
      arrow(s, x + lw + 0.1, yy + rowH / 2, aw - 0.2);
    });
  }
  // 記録によって値が違う数字を並べる。item：{ name, a: { value, from }, b: { value, from }, why, use: "a"|"b" }
  // use は元ネタがどちらを使うと書いている時だけ。その方の値を強調の色にし、「この資料で使う」と添える
  function sources(s, items, { labels = ["記録A", "記録B"], x = M, y, w = CW, rowH = 1.15, gap = 0.12 } = {}) {
    if (items.length > 4) warn.push(`記録の比べが${items.length}つ（4つまで）：${where()}`);
    const nw = 2.3, vw = 3.2, ww = w - nw - 2 * vw;
    overBottom(y + 0.45 + items.length * (rowH + gap) - gap, "記録の比べ", x, y, w);
    [[labels[0], x + nw], [labels[1], x + nw + vw], [items.some((it) => it.use) ? "違う訳・この資料での扱い" : "違う訳", x + nw + 2 * vw]].forEach(([t, lx]) => T(s, t, { x: lx + 0.15, y, w: vw, h: 0.35, fontSize: 12, bold: true, color: c.sub, valign: "middle" }));
    items.forEach((it, i) => {
      const yy = y + 0.45 + i * (rowH + gap);
      panel(s, x, yy, w, rowH, c.pale);
      T(s, it.name, { x: x + 0.15, y: yy, w: nw - 0.3, h: rowH, bold: true, valign: "middle" });
      [["a", x + nw], ["b", x + nw + vw]].forEach(([k, vx]) => {
        const v = it[k], used = it.use === k;
        if (bigW(v.value, 24) > vw - 0.3) warn.push(`記録の比べの数字が幅に入らない見込み：${where()}の「${it.name}」`);
        T(s, v.value, { x: vx + 0.15, y: yy + 0.1, w: vw - 0.3, h: 0.5, fontSize: 24, bold: true, color: used ? c.accent : c.text, valign: "middle" });
        const from = (used ? "この資料で使う｜" : "") + v.from;
        if (linesOf(from, 11, vw - 0.3) * 11 * 1.2 / 72 > rowH - 0.62) warn.push(`記録の比べの出どころが枠に入らない見込み（短い呼び名にし、正式な名前は脚注へ）：${where()}の「${it.name}」`);
        T(s, from, { x: vx + 0.15, y: yy + 0.62, w: vw - 0.3, h: rowH - 0.7, fontSize: 11, color: used ? c.accent : c.sub });
      });
      if (linesOf(it.why, 12, ww - 0.3) * 12 * 1.2 / 72 > rowH - 0.15) warn.push(`記録の比べの「違う訳」が枠に入らない見込み：${where()}の「${it.name}」`);
      T(s, it.why, { x: x + nw + 2 * vw + 0.15, y: yy, w: ww - 0.3, h: rowH, fontSize: 12, valign: "middle" });
    });
  }

  // 日程の横帯（ガント）。periods は列の名前（月など）。row：{ name, start, end（列の番号、endを含む）, label, tone }
  // deadline：{ at（列の番号）, text } で期限の縦の線（at の列の右の端）
  function gantt(s, { periods, rows, deadline, x = M, y, w = CW, nameW = 2.4, rowH = 0.55 } = {}) {
    if (rows.length > 8) warn.push(`日程の横帯が${rows.length}行（8行まで）：${where()}`);
    overBottom(y + (deadline ? 0.8 : 0.4) + rows.length * rowH, "日程の横帯", x, y, w);
    const pw = (w - nameW) / periods.length, gx = x + nameW;
    periods.forEach((p, i) => {
      T(s, p, { x: gx + i * pw, y, w: pw, h: 0.35, fontSize: 12, color: c.sub, align: "center", valign: "middle" });
      s.addShape(pres.shapes.LINE, { x: gx + i * pw, y: y + 0.4, w: 0, h: rows.length * rowH, line: { color: c.line, width: 0.5 } });
    });
    rows.forEach((r, i) => {
      const yy = y + 0.4 + i * rowH, [col] = tone(r.tone || "accent");
      if (i % 2 === 0) box(s, x, yy, w, rowH, c.pale);
      T(s, r.name, { x: x + 0.1, y: yy, w: nameW - 0.2, h: rowH, bold: true, valign: "middle" });
      const bx = gx + r.start * pw + 0.04, bw = (r.end - r.start + 1) * pw - 0.08;
      if (r.label && textW(r.label, 12) > bw - 0.1) warn.push(`日程の横帯の字が帯に入らない見込み（短くする）：${where()}の「${r.name}」`);
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: bx, y: yy + 0.1, w: bw, h: rowH - 0.2, fill: { color: col }, line: { color: col, width: 0 }, rectRadius: 0.08 });
      if (r.label) T(s, r.label, { x: bx, y: yy + 0.1, w: bw, h: rowH - 0.2, fontSize: 12, bold: true, color: "FFFFFF", align: "center", valign: "middle" });
    });
    if (deadline) {
      const lx = gx + (deadline.at + 1) * pw;
      // 期限は強調の色（お願いの表の期限と同じ）。悪い（bad）の赤にすると、節目が悪いことに読まれた（15版、量産開始・11月6日など）
      s.addShape(pres.shapes.LINE, { x: lx, y: y + 0.3, w: 0, h: rows.length * rowH + 0.15, line: { color: c.accent, width: 1.75, dashType: "dash" } });
      T(s, deadline.text, { x: lx - 3.2, y: y + 0.5 + rows.length * rowH, w: 3.15, h: 0.3, fontSize: 12, bold: true, color: c.accent, align: "right" });
    }
  }
  // 縦の時刻の流れ。item：{ time, text, key, tone }（key は要の出来事。地色と太字。色は強調の色、悪い出来事だけ tone: "bad"）
  function timeline(s, items, { x = M, y, w = CW, rowH = 0.42, timeW = 1.3 } = {}) {
    if (items.length > 11) warn.push(`時刻の流れが${items.length}行（11行まで。多い時は2枚に）：${where()}`);
    overBottom(y + items.length * rowH - 0.05, "時刻の流れ", x, y, w);
    items.forEach((it, i) => {
      const [kc, kp] = tone(it.tone || "accent");
      const yy = y + i * rowH, col = it.key ? kc : c.base;
      if (it.key) box(s, x, yy, w, rowH - 0.05, kp);
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: x + 0.05, y: yy + 0.05, w: timeW, h: rowH - 0.15, fill: { color: col }, line: { color: col, width: 0 }, rectRadius: 0.1 });
      T(s, it.time, { x: x + 0.05, y: yy + 0.05, w: timeW, h: rowH - 0.15, fontSize: 12, bold: true, color: "FFFFFF", align: "center", valign: "middle" });
      if (textW(it.text, 13) > w - timeW - 0.4) warn.push(`時刻の流れの字が1行に入らない見込み（短くする）：${where()}の「${it.time}」`);
      T(s, it.text, { x: x + timeW + 0.25, y: yy, w: w - timeW - 0.35, h: rowH - 0.05, fontSize: 13, bold: !!it.key, color: it.key ? kc : c.text, valign: "middle" });
    });
  }
  // 増減の滝：始まりの値から、増減を順に積み、終わりの値に至る。step：{ label, value（増は正、減は負）}
  // min を渡すと、そこを下の端にする（始まりと終わりの棒が長すぎて増減が見えない時。下の端が0でないことを lead か note に書く）
  // lowerIsBetter：減るのが良い数（時間・費用・件数・誤り）の時。減る段を緑、増える段を赤にする
  function waterfall(s, { start, steps, end, x = M, y, w, h, unit = "", min, lowerIsBetter = false }) {
    mark("増減の滝");
    if (y != null && h != null) { asKind = "増減の滝"; try { place(x, y, w, y + h, "増減の滝"); } finally { asKind = null; } }
    if (steps.length > 7) warn.push(`増減の滝の段が${steps.length}つ（7つまで。小さいものは「その他」にまとめる）：${where()}`);
    const bars = [{ label: start.label, from: 0, to: start.value, kind: "base" }];
    let cur = start.value;
    steps.forEach((st) => { bars.push({ label: st.label, from: cur, to: cur + st.value, kind: (st.value >= 0) !== lowerIsBetter ? "good" : "bad", v: st.value }); cur += st.value; });
    bars.push({ label: end.label, from: 0, to: cur, kind: "base" });
    if (end.value != null && Math.abs(end.value - cur) > 1e-6) warn.push(`増減の滝の終わりの値（${end.value}）が、始まりと増減の合計（${cur}）と合わない：${where()}`);
    if (min != null) bars.forEach((b) => { if (b.kind === "base") b.from = min; });
    const lo = min != null ? min : Math.min(0, ...bars.map((b) => Math.min(b.from, b.to))), hi = Math.max(...bars.map((b) => Math.max(b.from, b.to)));
    const top = y + 0.35, ph = h - 0.35 - 0.55, sc = (v) => top + ph * (hi - v) / (hi - lo || 1);
    const bw = w / bars.length, fmt = (v) => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toLocaleString("en-US") + unit;
    bars.forEach((b, i) => {
      const bx = x + i * bw + bw * 0.15, ww = bw * 0.7, y1 = sc(Math.max(b.from, b.to)), y2 = sc(Math.min(b.from, b.to));
      const col = b.kind === "base" ? c.base : tone(b.kind)[0], labelCol = b.kind === "base" ? HD : col;
      box(s, bx, y1, ww, Math.max(0.02, y2 - y1), col);
      const txt = b.kind === "base" ? b.to.toLocaleString("en-US") + unit : fmt(b.v);
      T(s, txt, { x: bx - 0.2, y: y1 - 0.32, w: ww + 0.4, h: 0.3, fontSize: 12, bold: true, color: labelCol, align: "center", valign: "bottom" });
      T(s, b.label, { x: x + i * bw, y: y + h - 0.5, w: bw, h: 0.5, fontSize: 11, align: "center", valign: "top", color: c.text });
      if (i < bars.length - 1) s.addShape(pres.shapes.LINE, { x: bx + ww, y: sc(b.to), w: bw * 0.3, h: 0, line: { color: c.sub, width: 0.75, dashType: "dash" } });
      if (textW(b.label, 11) > bw * 2) warn.push(`増減の滝の名前が長い（2行を超える見込み）：${where()}の「${b.label}」`);
    });
    s.addShape(pres.shapes.LINE, { x, y: sc(lo), w, h: 0, line: { color: c.line, width: 0.75 } });
  }
  // グラフの横に置く、番号つきの注釈（グラフの名前や題に①②を書いて結ぶ）。item：{ head, body, tone }
  function notesColumn(s, items, { x, y, w, rowH = 1.15 } = {}) {
    if (items.length > 4) warn.push(`番号つきの注釈が${items.length}つ（4つまで）：${where()}`);
    overBottom(y + items.length * rowH - 0.05, "番号つきの注釈", x, y, w);
    items.forEach((it, i) => {
      const yy = y + i * rowH, [col] = tone(it.tone || "accent");
      numCircle(s, i + 1, x, yy + 0.02, 0.4, col, 13);
      T(s, it.head, { x: x + 0.55, y: yy, w: w - 0.55, h: 0.42, bold: true, color: col, valign: "middle" });
      if (it.body) {
        if (bodyH(it.body, 12, w - 0.55) > rowH - 0.5) warn.push(`番号つきの注釈の字が入らない見込み（rowHを大きくするか、字を短く）：${where()}の「${it.head}」`);
        T(s, it.body, { x: x + 0.55, y: yy + 0.42, w: w - 0.55, h: rowH - 0.47, fontSize: 12, color: c.text });
      }
    });
  }
  // 矢印の線（流れ図・組織図）。(x1,y1)から(x2,y2)へ、縦か横の1本。head で先に矢じり
  const seg = (s, x1, y1, x2, y2, head, color = c.sub) => {
    const ln = { color, width: 1.5 };
    if (head) ln[x2 < x1 || y2 < y1 ? "beginArrowType" : "endArrowType"] = "triangle";
    s.addShape(pres.shapes.LINE, { x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1), line: ln });
  };
  // 流れ図：箱と矢印。分かれ道や状態の移り変わりも描く。12個まで
  // node：{ id, text, col, row, kind, tone }。col・row は格子の場所（0から。左上が0,0）
  //   kind：step（段、既定）・decision（分かれ目。問いの文で）・state（状態。白地に枠）・end（始まりと終わり。紺）
  // edge：{ from, to, label }。label は「はい」「いいえ」「差し戻し」など短く。矢印は縦か横、違う行と列なら1回だけ曲がる
  function flow(s, { nodes, edges = [], x = M, y, w = CW, h, boxW, boxH } = {}) {
    if (nodes.length > 12) warn.push(`流れ図の箱が${nodes.length}個（12個まで。多い時は2枚に分ける）：${where()}`);
    const byId = new Map(nodes.map((n) => [n.id, n])), cell = new Map();
    const cols = Math.max(...nodes.map((n) => n.col)) + 1, rows = Math.max(...nodes.map((n) => n.row)) + 1;
    const cw = w / cols, rh = h / rows;
    const bw = boxW || Math.min(cw - 0.8, 3.2), bh = boxH || Math.min(rh - 0.4, 1.0);
    place(x, y, w, y + h, "流れ図");
    nodes.forEach((n) => {
      const k = `${n.col},${n.row}`;
      if (cell.has(k)) warn.push(`流れ図の「${n.text}」と「${cell.get(k).text}」が同じ場所（col・row）にある：${where()}`);
      cell.set(k, n);
    });
    const cx = (n) => x + (n.col + 0.5) * cw, cy = (n) => y + (n.row + 0.5) * rh;
    // a と b の間（同じ行か列）に、ほかの箱があるか
    const blocked = (a, b, c0, r0, c1, r1) => nodes.some((n) => n !== a && n !== b &&
      ((r0 === r1 && n.row === r0 && n.col > Math.min(c0, c1) && n.col < Math.max(c0, c1)) ||
       (c0 === c1 && n.col === c0 && n.row > Math.min(r0, r1) && n.row < Math.max(r0, r1))));
    edges.forEach((e) => {
      const a = byId.get(e.from), b = byId.get(e.to);
      if (!a || !b) { warn.push(`流れ図の矢印の「${!a ? e.from : e.to}」が、箱の id に無い：${where()}`); return; }
      const ax = cx(a), ay = cy(a), bx = cx(b), by = cy(b), dx = Math.sign(bx - ax), dy = Math.sign(by - ay);
      let segs, hit = false;
      if (a.row === b.row) { segs = [[ax + dx * bw / 2, ay, bx - dx * bw / 2, by]]; hit = blocked(a, b, a.col, a.row, b.col, b.row); }
      else if (a.col === b.col) { segs = [[ax, ay + dy * bh / 2, bx, by - dy * bh / 2]]; hit = blocked(a, b, a.col, a.row, b.col, b.row); }
      else if (!cell.has(`${a.col},${b.row}`)) { // 縦に出て、横から入る
        segs = [[ax, ay + dy * bh / 2, ax, by], [ax, by, bx - dx * bw / 2, by]];
        hit = blocked(a, b, a.col, a.row, a.col, b.row) || blocked(a, b, a.col, b.row, b.col, b.row);
      } else { // 横に出て、縦から入る
        segs = [[ax + dx * bw / 2, ay, bx, ay], [bx, ay, bx, by - dy * bh / 2]];
        hit = cell.has(`${b.col},${a.row}`) || blocked(a, b, a.col, a.row, b.col, a.row) || blocked(a, b, b.col, a.row, b.col, b.row);
      }
      if (hit) warn.push(`流れ図の「${a.text}」→「${b.text}」の矢印が、間の箱を通る（col・rowを動かす）：${where()}`);
      segs.forEach(([x1, y1, x2, y2], i) => seg(s, x1, y1, x2, y2, i === segs.length - 1));
      if (e.label) {
        const [x1, y1, x2, y2] = segs[0], need = textW(e.label, 11) + 0.15, lw = Math.max(0.8, need);
        if (y1 === y2) {
          if (need > Math.abs(x2 - x1) + 0.1) warn.push(`流れ図の矢印の字「${e.label}」が長い（短くするか、箱の間を広げる）：${where()}`);
          T(s, e.label, { x: (x1 + x2) / 2 - lw / 2, y: y1 - 0.3, w: lw, h: 0.26, fontSize: 11, bold: true, color: c.sub, align: "center", valign: "bottom" });
        } else T(s, e.label, { x: x1 + 0.08, y: (y1 + y2) / 2 - 0.13, w: lw, h: 0.26, fontSize: 11, bold: true, color: c.sub, valign: "middle" });
      }
    });
    nodes.forEach((n) => {
      const bx = cx(n) - bw / 2, by = cy(n) - bh / 2, kind = n.kind || "step";
      const [col, pale] = tone(n.tone || (kind === "decision" ? "caution" : kind === "state" ? "accent" : "plain"));
      let tw = bw - 0.2, txt = { color: c.text, bold: false };
      if (kind === "end") {
        s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: bx, y: by, w: bw, h: bh, fill: { color: c.base }, line: { color: c.base, width: 0 }, rectRadius: bh / 2 });
        txt = { color: "FFFFFF", bold: true };
      } else if (kind === "decision") {
        s.addShape(pres.shapes.HEXAGON, { x: bx, y: by, w: bw, h: bh, fill: { color: pale }, line: { color: col, width: 1.25 } });
        tw = bw - 0.5; txt = { color: c.text, bold: true };
      } else if (kind === "state") {
        s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: bx, y: by, w: bw, h: bh, fill: { color: PG }, line: { color: col, width: 1.5 }, rectRadius: 0.12 });
        txt = { color: col, bold: true };
      } else box(s, bx, by, bw, bh, pale);
      if (linesOf(n.text, 13, tw) * 13 * 1.2 / 72 > bh - 0.08) warn.push(`流れ図の箱の字が入らない見込み（短くするか、boxW・boxHを大きく）：${where()}の「${n.text}」`);
      T(s, n.text, { x: cx(n) - tw / 2, y: by, w: tw, h: bh, fontSize: 13, align: "center", valign: "middle", ...txt });
    });
  }
  // 組織図（木の形）。node：{ name, sub（役目・人数など、任意）, tone, children }。3段まで
  // 1段目（root）は上の真ん中、2段目は横に並べ（6つまで）、3段目は2段目の下に縦に並べる（5つまで）
  function orgTree(s, root, { x = M, y, w = CW, h, boxH = 0.75, leafH = 0.5 } = {}) {
    const kids = root.children || [];
    if (kids.length > 6) warn.push(`組織図の2段目が${kids.length}つ（6つまで。多い時は表にするか2枚に）：${where()}`);
    const n1 = Math.max(1, kids.length), slot = w / n1, bw = Math.min(slot - 0.25, 3.0);
    const y1 = y + boxH + 0.5, yLeaf = y1 + boxH + 0.2, maxLeaves = Math.max(0, ...kids.map((k) => (k.children || []).length));
    const bottom = maxLeaves ? yLeaf + maxLeaves * (leafH + 0.1) - 0.1 : y1 + boxH;
    if (h != null && bottom > y + h + 0.05) warn.push(`組織図が渡した高さを超える見込み（3段目を減らすか、boxH・leafHを小さく）：${where()}`);
    place(x, y, w, bottom, "組織図");
    const label = (n, pt) => [{ text: n.name, options: { bold: true, breakLine: !!n.sub } }, ...(n.sub ? [{ text: n.sub, options: { fontSize: 11, bold: false, color: c.sub } }] : [])];
    const fits = (n, pt, ww, hh) => linesOf(n.name, pt, ww) * pt * 1.2 / 72 + (n.sub ? linesOf(n.sub, 11, ww) * 11 * 1.2 / 72 : 0) <= hh - 0.06;
    // 1段目
    const rw = Math.min(3.4, w), rx = x + (w - rw) / 2;
    s.addShape(pres.shapes.RECTANGLE, { x: rx, y, w: rw, h: boxH, fill: { color: c.base }, line: { color: c.base, width: 0 } });
    if (!fits(root, 14, rw - 0.2, boxH)) warn.push(`組織図の「${root.name}」の字が入らない見込み：${where()}`);
    T(s, label(root).map((r, i) => (i === 0 ? { ...r, options: { ...r.options, color: "FFFFFF" } } : { ...r, options: { ...r.options, color: c.on_dark_sub } })), { x: rx + 0.1, y, w: rw - 0.2, h: boxH, fontSize: 14, align: "center", valign: "middle" });
    if (!kids.length) return;
    // 1段目から2段目への線：真ん中から下へ、横の線、各箱へ下へ
    const mid = y + boxH + 0.25, centers = kids.map((_, i) => x + (i + 0.5) * slot);
    seg(s, x + w / 2, y + boxH, x + w / 2, mid, false, c.line);
    if (kids.length > 1) seg(s, centers[0], mid, centers[centers.length - 1], mid, false, c.line);
    kids.forEach((k, i) => {
      const kx = centers[i] - bw / 2, [col, pale] = tone(k.tone || "accent");
      seg(s, centers[i], mid, centers[i], y1, false, c.line);
      box(s, kx, y1, bw, boxH, pale);
      if (!fits(k, 13, bw - 0.2, boxH)) warn.push(`組織図の「${k.name}」の字が入らない見込み（短くするか、2段目を減らす）：${where()}`);
      T(s, label(k).map((r, j) => (j === 0 ? { ...r, options: { ...r.options, color: col } } : r)), { x: kx + 0.1, y: y1, w: bw - 0.2, h: boxH, fontSize: 13, align: "center", valign: "middle" });
      const leaves = k.children || [];
      if (leaves.length > 5) warn.push(`組織図の「${k.name}」の下が${leaves.length}つ（5つまで）：${where()}`);
      if (leaves.some((l) => (l.children || []).length)) warn.push(`組織図の4段目は描かない（「${k.name}」の下。表にするか、その部分だけ別の1枚に）：${where()}`);
      leaves.forEach((l, j) => {
        const ly = yLeaf + j * (leafH + 0.1), lx = kx + 0.3, lw = bw - 0.3;
        seg(s, kx + 0.15, y1 + boxH, kx + 0.15, ly + leafH / 2, false, c.line);
        seg(s, kx + 0.15, ly + leafH / 2, lx, ly + leafH / 2, false, c.line);
        s.addShape(pres.shapes.RECTANGLE, { x: lx, y: ly, w: lw, h: leafH, fill: { color: PG }, line: { color: c.line, width: 1 } });
        if (!fits(l, 12, lw - 0.2, leafH)) warn.push(`組織図の「${l.name}」の字が入らない見込み（短くするか、leafHを大きく）：${where()}`);
        T(s, l.sub ? [{ text: l.name, options: { bold: true } }, { text: "　" + l.sub, options: { color: c.sub, fontSize: 11 } }] : l.name, { x: lx + 0.1, y: ly, w: lw - 0.2, h: leafH, fontSize: 12, valign: "middle" });
      });
    });
  }
  // 結びの1枚（紺の全面）。text は結論の1〜2文。points は根拠や次の手を3つまで
  function closing(text, { label = "まとめ", points = [] } = {}) {
    slideNo++; slideTitle = text;
    if (points.length > 3) warn.push(`結びの1枚の項目が${points.length}つ（3つまで）：${where()}`);
    if (linesOf(text, 28, W - 1.6) > 2) warn.push(`結びの1枚の文が2行を超える見込み（短くする）：${where()}`);
    const s = pres.addSlide({ masterName: "CLOSING", sectionTitle: section });
    T(s, label, { x: 0.8, y: 0.8, w: 6, h: 0.4, fontSize: 14, bold: true, color: c.accent_light });
    T(s, text, { x: 0.8, y: 1.3, w: W - 1.6, h: 1.4, fontSize: 28, bold: true, color: "FFFFFF", valign: "top", fontFace: HF });
    const n = points.length, gw = 0.25, pw = n ? (W - 1.6 - gw * (n - 1)) / n : 0;
    points.forEach((p, i) => {
      const px = 0.8 + i * (pw + gw);
      s.addShape(pres.shapes.RECTANGLE, { x: px, y: 3.4, w: pw, h: 2.1, fill: { color: "FFFFFF", transparency: 88 }, line: { color: c.accent_light, width: 0.75 } });
      T(s, p.head, { x: px + 0.2, y: 3.55, w: pw - 0.4, h: 0.6, fontSize: 16, bold: true, color: c.accent_light, valign: "middle" });
      if (p.body) {
        if (bodyH(p.body, 13, pw - 0.4) > 1.2) warn.push(`結びの1枚の「${p.head}」の字が入らない見込み：${where()}`);
        T(s, p.body, { x: px + 0.2, y: 4.2, w: pw - 0.4, h: 1.2, fontSize: 13, color: "FFFFFF" });
      }
    });
    return s;
  }

  // 同じ組み方だけのページ（カードの横並びだけ・表だけ）が3枚続いたら注意。同じ見出しの表の続き（8行を超えて2枚に分けた表）は数えない
  const WATCH = { "カード": "カードの横並び", "表": "表" };
  function checkRepeats() {
    const IGNORE = new Set(["示唆の帯", "番号つきの注釈"]);
    const sig = (n) => { const k = [...(kinds[n] || [])].filter((x) => !IGNORE.has(x)); return k.length === 1 && WATCH[k[0]] ? k[0] : null; };
    let run = 1;
    for (let n = 2; n <= slideNo; n++) {
      const a = sig(n - 1), b = sig(n);
      const same = a && a === b && contentPages.has(n - 1) && contentPages.has(n) && !(a === "表" && tableHeads[n - 1] && tableHeads[n - 1] === tableHeads[n]);
      run = same ? run + 1 : 1;
      if (run === 3) warn.push(`${WATCH[b]}だけのページが3枚続く（${n - 2}〜${n}枚目）。中身の形を見直し、1枚は別の形に（縦の並び iconList・問いと答え qa・大きな一文 statement・表とカードの入れ替え・グラフ）。同じ表の続きなら数えない`);
    }
  }
  // ── 報告用の部品（11/27）。どの見せ方・デザインでも使えるが、報告の結果のまとめ・前提の表のために足した
  // 印（○△×−）を枠つきの小さな箱で描く。○◎〇＝良い、△＝注意、×✕＝悪い、−ー-＝灰（揃える物が無い・対象外）
  const markToneOf = (m) => (/^[◎○〇]$/.test(m) ? "good" : /^△$/.test(m) ? "caution" : /^[×✕]$/.test(m) ? "bad" : /^[−ー\-–]$/.test(m) ? "muted" : null);
  function markBox(s, m, x, y, d = 0.27) {
    const tn = markToneOf(m);
    if (!tn) warn.push(`印「${m}」は○△×−のどれでもない（印の箱は○◎〇・△・×✕・−だけ）：${where()}`);
    const [col, pale] = tn === "muted" ? [c.sub, c.pale] : tone(tn || "plain");
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w: d, h: d, rectRadius: 0.05, fill: { color: pale }, line: { color: col, width: 0.75 } });
    T(s, m, { x, y, w: d, h: d, fontSize: Math.round(d * 40), bold: true, color: col, align: "center", valign: "middle" });
  }
  // 印つきの表：行＝見るもの、列＝候補（結果のまとめ）や、項目×相手×揃っているか（前提）。自分で描く（PPTXの表の中には箱を置けないため）
  //   cell：文字か { text, mark, value, sub }。value は大きな数字、sub はその下の小さな字（何の数か：「400問中3問」）
  //   recommend：推す列の番号（列の地を強調の地色にし、左に強調の色の帯）。refCols：参考の列（ほかの人の数字。字を灰色に）
  function marksTable(s, { header, rows, x = M, y, w = CW, colW, rowH, recommend = null, refCols = [], headH = 0.48, fontSize = S.body }) {
    if (rows.length > 8) warn.push(`印つきの表が${rows.length}行（8行まで）：${where()}`);
    const cws = colW || header.map(() => w / header.length);
    if (colW && Math.abs(colW.reduce((a, b) => a + b, 0) - w) > 0.05) warn.push(`印つきの表の列の幅の合計（${colW.reduce((a, b) => a + b, 0).toFixed(2)}）が表の幅（${w.toFixed(2)}）と合わない：${where()}`);
    if (cws.length !== header.length) warn.push(`印つきの表の列の幅の数（${cws.length}）が見出しの列の数（${header.length}）と合わない：${where()}`);
    const xs = cws.reduce((a, cw) => [...a, a[a.length - 1] + cw], [x]);
    const obj = (v) => (typeof v === "object" && v !== null ? v : { text: v == null ? "" : String(v) });
    const big = Math.round(fontSize * 1.55), pad = 0.15, md = 0.27;
    const hasValue = rows.some((r) => r.some((v) => obj(v).value != null));
    const baseH = rowH || (hasValue ? 0.82 : 0.5);
    const textH = (o, ci) => { const tw = Math.max(0.3, cws[ci] - 2 * pad - (o.mark ? md + 0.1 : 0)); return o.text ? linesOf(o.text, fontSize, tw) * fontSize * 1.3 / 72 + 0.22 : 0; };
    const hs = rows.map((r) => Math.max(baseH, ...r.map((v, ci) => textH(obj(v), ci))));
    const total = headH + hs.reduce((a, b) => a + b, 0);
    place(x, y, w, y + total, "印つきの表");
    // 頭の行の地：fill のデザインは紺の地に白い字、ほかはふつうのカードの地（報告は生成り）
    const headFill = SH.table_head === "fill" && TS !== "minimal" ? c.base : SH.table_head === "light" ? c.accent_pale : c.pale;
    const headCol = headFill === c.base ? "FFFFFF" : HD;
    s.addShape(pres.shapes.RECTANGLE, { x, y, w, h: headH, fill: { color: headFill }, line: { color: headFill, width: 0 } });
    if (recommend != null) {
      s.addShape(pres.shapes.RECTANGLE, { x: xs[recommend], y: y + headH, w: cws[recommend], h: total - headH, fill: { color: c.accent_pale }, line: { color: c.accent_pale, width: 0 } });
      s.addShape(pres.shapes.RECTANGLE, { x: xs[recommend], y: y + headH, w: 0.05, h: total - headH, fill: { color: c.accent }, line: { color: c.accent, width: 0 } });
    }
    header.forEach((hd, ci) => T(s, hd, { x: xs[ci] + pad, y, w: cws[ci] - 2 * pad, h: headH, fontSize: fontSize - 1, bold: true, color: refCols.includes(ci) ? c.sub : headCol, valign: "middle" }));
    let yy = y + headH;
    rows.forEach((r, ri) => {
      const rh = hs[ri];
      r.forEach((v, ci) => {
        const o = obj(v), ref = refCols.includes(ci), col = ref ? c.sub : c.text, cx = xs[ci] + pad + (ci === recommend ? 0.05 : 0), cw = cws[ci] - 2 * pad;
        if (o.value != null) {
          if (o.sub == null && !ref) warn.push(`印つきの表の大きな数字「${o.value}」に、何の数か（sub：「400問中3問」など）が無い：${where()}`);
          let vx = cx;
          if (o.mark) { markBox(s, o.mark, cx, yy + 0.155, md); vx += md + 0.1; }
          T(s, String(o.value), { x: vx, y: yy + 0.08, w: cx + cw - vx, h: 0.42, fontSize: big, bold: true, color: col, valign: "middle", ...(cfg.font.number_face ? { fontFace: cfg.font.number_face } : {}) });
          if (o.sub) T(s, o.sub, { x: cx, y: yy + 0.5, w: cw, h: 0.28, fontSize: S.note, color: c.sub, valign: "top" });
        } else {
          const one = rh <= baseH + 0.01;
          let tx = cx;
          if (o.mark) { markBox(s, o.mark, cx, one ? yy + (rh - md) / 2 : yy + 0.12, md); tx += md + 0.1; }
          if (o.text) T(s, o.text, { x: tx, y: yy, w: cx + cw - tx, h: rh, fontSize, bold: ci === 0, color: col, valign: one ? "middle" : "top", ...(one ? {} : { margin: [0.11, 0, 0, 0] }) });
        }
      });
      yy += rh;
      s.addShape(pres.shapes.LINE, { x, y: yy, w, h: 0, line: { color: c.line, width: 0.75 } });
    });
    s.addShape(pres.shapes.LINE, { x, y: y + headH, w, h: 0, line: { color: c.line, width: 0.75 } });
    return y + total;
  }
  // 印の凡例：ページの下の脚注の上の行に、印の箱と意味を横に並べる。items：[{ mark: "○", text: "揃えた" }]
  function legend(s, items, { x = M, y = P.height - 1.02 } = {}) {
    const pt = S.note, d = 0.22;
    let cx = x;
    items.forEach((it) => {
      markBox(s, it.mark, cx, y + 0.02, d);
      const tw = textW(it.text, pt) + 0.1;
      T(s, it.text, { x: cx + d + 0.08, y, w: tw, h: d + 0.04, fontSize: pt, color: c.sub, valign: "middle" });
      cx += d + 0.08 + tw + 0.25;
    });
    place(x, y, cx - x, y + d + 0.04, "凡例");
  }
  // 文の段：箱なしの小見出しと「・」の箇条を、2〜3段に横に並べる（表やグラフの下の、訳・補足）。col：{ head, body: ["1行", …] }
  function textColumns(s, cols, { x = M, y, w = CW, gap = 0.4, fontSize = S.body } = {}) {
    if (cols.length > 3) warn.push(`文の段が${cols.length}つ（3つまで）：${where()}`);
    const cw = (w - gap * (cols.length - 1)) / cols.length;
    let bottom = y;
    cols.forEach((col, i) => {
      const cx = x + i * (cw + gap), body = Array.isArray(col.body) ? col.body : col.body ? [col.body] : [];
      if (RR && body.length > (RR.max_bullets || 4)) warn.push(`報告用なのに「${String(col.head || "").slice(0, 12)}」の箇条が${body.length}つ（${RR.max_bullets || 4}つまで）：${where()}`);
      let yy = y;
      if (col.head) { T(s, col.head, { x: cx, y: yy, w: cw, h: 0.36, fontSize, bold: true, color: HD, valign: "middle" }); yy += 0.4; }
      const n = body.reduce((a, b) => a + linesOf("・" + b, fontSize, cw), 0), h = n * fontSize * 1.45 / 72 + 0.05;
      if (body.length) T(s, body.map((b, j) => ({ text: "・" + b, options: { breakLine: j < body.length - 1 } })), { x: cx, y: yy, w: cw, h, fontSize, color: c.text, lineSpacingMultiple: 1.2 });
      bottom = Math.max(bottom, yy + h);
    });
    place(x, y, w, bottom, "文の段");
    return bottom;
  }
  // 発表者のノート（PPTXのノート）。話す用で、表の数・補足・カードに入りきらない説明を、ページでなくノートに書く（11/19）。どの見せ方でも使える
  function notes(s, text) {
    // PDFだけで渡す時（作って見る.sh の SLIDE_OUTPUT=pdf）は、ノートが読み手に届かない（11/27）
    if (process.env.SLIDE_OUTPUT === "pdf") warn.push(`PDFだけで渡すのに、発表者のノートを使った（PDFにはノートが入らない。要る中身はページか脚注へ）：${where()}`);
    s.addNotes(Array.isArray(text) ? text.join("\n") : String(text));
    (noteCount[slideNo] = (noteCount[slideNo] || 0) + 1);
  }
  const noteCount = {};
  // 話す用：1枚に見せる物は1つ。グラフと表を同じページに並べない
  const CHARTS = new Set(["棒", "棒グラフ", "前後の2本", "100%の積み上げ", "折れ線", "ドーナツ", "散布図", "増減の滝"]);
  function checkTalkPages() {
    if (!TR) return;
    for (let n = 1; n <= slideNo; n++) {
      const k = [...(kinds[n] || [])];
      if (k.includes("表") && k.some((x) => CHARTS.has(x))) warn.push(`話す用なのに${n}枚目にグラフと表が並んでいる（グラフで言えることはグラフだけに。表の数は kit.notes でノートへ、要る時は表だけのページに）`);
    }
  }
  // 話す用：見出しの下の中身のまとまりを、ページの縦の真ん中に寄せる（上に詰めて下が空くのを避ける。11/20）。
  //   導入の1行・脚注は動かさない。下の空きが0.3インチ以下なら動かさない
  function centerTalkPages() {
    if (!TR) return;
    for (const n of contentPages) {
      const s = pageOf[n];
      if (!s) continue;
      const objs = s._slideObjects.filter((o) => o.options && typeof o.options.y === "number" && typeof o.options.h === "number" && !FIXED.has(o)
        && o.options.y >= AREA.top(false) - 0.05 && o.options.y < AREA.bottom);
      if (!objs.length) continue;
      const lo = Math.min(...objs.map((o) => o.options.y)), hi = Math.max(...objs.map((o) => o.options.y + o.options.h));
      const room = AREA.bottom - hi;
      if (room <= 0.3) continue;
      const d = room / 2;
      objs.forEach((o) => { o.options.y += d; });
    }
  }
  // 報告用：1枚に図か表は1つ（11/27）
  const FIGURES = new Set([...CHARTS, "表", "印つきの表", "比べ表", "流れ図", "組織図"]);
  function checkReportPages() {
    if (!RR) return;
    for (let n = 1; n <= slideNo; n++) {
      const k = [...(kinds[n] || [])].filter((x) => FIGURES.has(x));
      if (k.length > (RR.max_figures || 1)) warn.push(`報告用なのに${n}枚目に図や表が${k.length}つある（${k.join("・")}。1枚に1つ。ページを分けるか、片方を脚注・文へ）`);
    }
  }
  // 画像と重ねる形（12/10）：背景の画像・写真の上の半透明の面・光る字
  //   background(s, "表紙.jpg")：画像を、そのページの背景に（相対の名前は環境変数 SLIDE_IMAGES のフォルダから。無ければ注意）
  //   veil(s, { x, y, w, h, transparency })：写真の上の字を読ませる半透明の面（既定は全面・濃い色・透明度40）
  //   GLOW：大きな数字や題を、強調の色でにじませる文字の光彩（T の glow に渡す）
  const IMG_DIR = process.env.SLIDE_IMAGES || "";
  function background(s, file) {
    const p = path.isAbsolute(file) ? file : path.join(IMG_DIR, file);
    if (fs.existsSync(p)) s.background = { path: p };
    else warn.push(`背景の画像が無い（SLIDE_IMAGES か名前を見直す）：${p}`);
  }
  function veil(s, { x = 0, y = 0, w = W, h = P.height, transparency = 40, color } = {}) {
    const col = color || (PG === "FFFFFF" ? "FFFFFF" : "050C1C");
    s.addShape(pres.shapes.RECTANGLE, { x, y, w, h, fill: { color: col, transparency }, line: { color: col, transparency: 100 } });
  }
  const GLOW = { size: 12, opacity: 0.45, color: c.accent };
  // フッター：本文のページの下に極細の罫線と資料の名前（kit.footer("名前")で入れる。12/10）
  let FOOTER = "";
  function footer(text) { FOOTER = text; }
  function pageMarks() {
    const total = slideNo, pad = (n) => String(n).padStart(2, "0");
    for (const [n, s] of Object.entries(pageOf)) {
      if (FOOTER) {
        s.addShape(pres.shapes.LINE, { x: M, y: P.height - 0.55, w: CW, h: 0, line: { color: c.line, width: 0.5 } });
        T(s, FOOTER, { x: M, y: P.height - 0.48, w: CW - 2, h: 0.3, fontSize: S.note, color: c.sub, valign: "middle" });
      }
      if (OF_TOTAL) T(s, `${pad(n)} / ${pad(total)}`, { x: W - M - 1.6, y: P.height - 0.48, w: 1.6, h: 0.3, fontSize: S.note, color: c.sub, align: "right", valign: "middle" });
    }
  }
  async function finish(out) {
    pageMarks();
    checkRepeats();
    checkTalkPages();
    checkReportPages();
    centerTalkPages();
    await pres.writeFile({ fileName: out });
    if (applyTheme) await applyTheme(out, THEME);
    warn.forEach((w) => console.warn("注意：" + w));
    return out;
  }

  return { cfg, pres, C, HEX, S, W, M, CW, T, lead, note, B, box, card, numCircle, arrow, TH, TD, tableOpts, heatShade, heatWhite, chartBase, ICON, iconCircle, allowManyIcons, cover, content, toc, chapter, part, finish, notes, footer, background, veil, GLOW,
    AREA, split, tone, cardsRow, iconList, qa, statement, bigNumbers, kpiTiles, stepsRow, stepsColumn, twoRows, callout, table, bar, bars, stacked, line, donut, scatter, compare, progress, asks, pairs, sources, gantt, timeline, waterfall, notesColumn, flow, orgTree, closing, marksTable, legend, textColumns };
};
