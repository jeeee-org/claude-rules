// 見本の3版：2版の中身を、設定のファイルと部品に分けて組み直したもの。
// 見た目の値はすべて「スライドの設定.yaml」、形は「スライドの部品.js」。この台本は中身と並べ方だけを持つ。
// 2版からの変更：項目が7つの時は「表」と「2段」の使い分けに決めた（2ページに分ける案は外した）。目次と中扉は章が3つ以上の時だけ。
// 題材は2027年度の国内自動車市場の見通し。数字はすべて架空。
// 実行：NODE_PATH=<node_modules> node この台本 出力.pptx [設定.yaml]
const path = require("path");
const OUT = process.argv[2] || "deck.pptx";
const SETTINGS = process.argv[3] || path.join(__dirname, "スライドの設定.yaml");
const kit = require(path.join(__dirname, "スライドの部品.js"))(SETTINGS);
const { pres, HEX, S, M, CW, T, lead, note, B, box, card, numCircle, arrow, TH, TD, tableOpts, heatShade, heatWhite, chartBase, ICON, iconCircle } = kit;

(async () => {
  // ───────── 表紙・目次
  kit.cover("2027年度の国内自動車市場の見通し", "見本の3版：設定のファイルで見た目を変えられる形\n数字・社名・出典はすべて架空");
  {
    const s = await kit.toc([
      { h: "市場の見通し", b: "新車販売・動力別・法人の車両・周りの市場", p: "3〜10" },
      { h: "次のステップ", b: "当社が来月までに決めること", p: "11〜14" },
      { h: "当社の打ち手", b: "7つの打ち手と、その並べ方", p: "15〜17" },
    ]);
    note(s, `目次と中扉：章が${kit.cfg.layout_rules.toc_and_sections.min_chapters}つ以上ある長い資料にだけ入れる。章の番号の四角は中扉と同じ形にそろえる`);
  }

  // ───────── 1 市場の見通し（グラフ）
  kit.chapter(1, "市場の見通し", "新車販売は小幅に増え、伸びを引っ張るのは電動車と法人の車両\n（この章はグラフの見本：縦棒・横棒＋表・積み上げ・2本の比べ・散布図・ヒートマップ）");

  // 縦棒：強調は1本だけ
  {
    const s = await kit.content("新車販売：2027年度は約448万台（+1.8%）");
    lead(s, "2024年度の落ち込みは一時的で、2年続けて小幅なプラス");
    T(s, "新車販売（登録車＋軽自動車、万台）", { x: M, y: 1.9, w: 8.0, h: 0.35, bold: true });
    s.addChart(pres.charts.BAR, [{ name: "新車販売", labels: ["2023年度\n実績", "2024年度\n実績", "2025年度\n実績", "2026年度\n見込み", "2027年度\n予測"], values: [432, 425, 433, 440, 448] }], {
      x: M, y: 2.3, w: 8.0, h: 4.3, barDir: "col", ...chartBase(),
      chartColors: [HEX.muted, HEX.muted, HEX.muted, HEX.accentLight, HEX.accent],
      valAxisMinVal: 380, valAxisMaxVal: 460, dataLabelPosition: "outEnd", dataLabelFontSize: 14,
    });
    card(s, { x: 8.9, y: 1.9, w: 3.93, h: 2.2, head: "上振れの要因", color: HEX.good, fill: HEX.goodPale, bodySize: 12,
      body: [B("新しい型の投入が多い（主な会社で計14車種）"), B("2024年度の落ち込みは出荷停止による一時的なもの", true)] });
    card(s, { x: 8.9, y: 4.3, w: 3.93, h: 2.2, head: "下振れの要因", color: HEX.bad, fill: HEX.badPale, bodySize: 12,
      body: [B("金利の上昇（ローンの金利+0.5%で販売が約1%減る試算）"), B("部品の供給の遅れ", true)] });
    note(s, "縦軸は380万台から（差を見やすくするため）。強調は予測の1本だけ、見込みは薄い色、実績は灰。出典：架空の業界団体の統計（2026年9月）");
  }

  // 横棒＋表
  {
    const s = await kit.content("動力別：HEVが過半、BEVが最も伸びる（+42%）");
    lead(s, "2027年度の予測、合計448万台。BEVはまだ4.3%だが、伸びは他を大きく上回る");
    s.addChart(pres.charts.BAR, [{ name: "台数", labels: ["HEV", "ガソリン", "ディーゼル", "BEV", "PHEV", "FCEV"], values: [233, 145, 39, 19.3, 11.2, 0.5] }], {
      x: M, y: 1.95, w: 6.0, h: 4.6, barDir: "bar", ...chartBase(), barGapWidthPct: 45, catAxisOrientation: "maxMin",
      chartColors: [HEX.muted, HEX.muted, HEX.muted, HEX.accent, HEX.muted, HEX.muted],
      dataLabelPosition: "outEnd", dataLabelFormatCode: "0.0", valAxisMaxVal: 280, catAxisLabelFontSize: 13,
    });
    const g = (t, o = {}) => TD(t, { align: "right", color: HEX.good, bold: true, ...o });
    const r = (t) => TD(t, { align: "right", color: HEX.bad, bold: true });
    const R = (t, o = {}) => TD(t, { align: "right", ...o });
    const hot = { fill: { color: HEX.accentPale } };
    s.addTable([
      [TH("動力"), TH("台数（万台）"), TH("割合"), TH("前年度比")],
      [TD("HEV", { bold: true }), R("233.0"), R("52.0%"), g("+4%")],
      [TD("ガソリン", { bold: true }), R("145.0"), R("32.4%"), r("−9%")],
      [TD("ディーゼル", { bold: true }), R("39.0"), R("8.7%"), r("−6%")],
      [TD("BEV", { bold: true, color: HEX.accent, ...hot }), R("19.3", hot), R("4.3%", hot), g("+42%", hot)],
      [TD("PHEV", { bold: true }), R("11.2"), R("2.5%"), g("+25%")],
      [TD("FCEV", { bold: true }), R("0.5"), R("0.1%"), g("+10%")],
      [TD("合計", { bold: true }), R("448.0", { bold: true }), R("100%", { bold: true }), g("+1.8%")],
    ], tableOpts(6.9, 2.0, 5.93, [1.6, 1.6, 1.3, 1.43], { rowH: 0.5 }));
    note(s, "横棒は大きい順に上から。強調はBEVの1本と表の1行だけ。前年度比はプラス＝良い色・マイナス＝悪い色。出典：架空の調査会社の予測（2026年10月）");
  }

  // 100%の積み上げ＋大きな数字
  {
    const s = await kit.content("法人の車両：社用車の28%がBEV・PHEVに");
    lead(s, "法人の車両は新車の約4分の1（約110万台）。電動化は個人より速い");
    T(s, "契約する社用車の動力の内訳（リース会社3社、%）", { x: M, y: 1.9, w: 7.6, h: 0.35, bold: true });
    const yrs = ["2025年度", "2026年度\n見込み", "2027年度\n予測"];
    s.addChart(pres.charts.BAR, [
      { name: "BEV", labels: yrs, values: [4, 6, 7] },
      { name: "PHEV", labels: yrs, values: [9, 15, 21] },
      { name: "HEV", labels: yrs, values: [32, 30, 29] },
      { name: "ガソリン・ディーゼル", labels: yrs, values: [55, 49, 43] },
    ], {
      x: M, y: 2.3, w: 7.6, h: 4.35, barDir: "col", barGrouping: "percentStacked", ...chartBase(), barGapWidthPct: 70,
      chartColors: [HEX.accent, HEX.accentLight, ...HEX.mutedSteps],
      dataLabelPosition: "ctr", dataLabelColor: "FFFFFF", showLegend: true, legendPos: "b",
    });
    box(s, 8.5, 1.9, 4.33, 2.55, HEX.accentPale);
    T(s, "BEV＋PHEVの割合（2027年度）", { x: 8.7, y: 2.05, w: 3.9, h: 0.4, fontSize: 14, bold: true, color: HEX.accent });
    T(s, [{ text: "13%", options: { fontSize: 24, color: HEX.sub, bold: true } }, { text: " → ", options: { fontSize: 24, color: HEX.sub } }, { text: "28%", options: { fontSize: S.big_number + 8, color: HEX.accent, bold: true } }],
      { x: 8.7, y: 2.5, w: 3.9, h: 1.1, valign: "middle" });
    T(s, "2025年度から2年で2倍以上", { x: 8.7, y: 3.7, w: 3.9, h: 0.4 });
    [["36%", "社用車が100台以上の会社", HEX.accent, 8.5], ["19%", "社用車が100台未満の会社", HEX.sub, 10.76]].forEach(([v, t, col, x]) => {
      box(s, x, 4.65, 2.07, 2.0, HEX.pale);
      T(s, v, { x: x + 0.2, y: 4.8, w: 1.7, h: 0.75, fontSize: 32, bold: true, color: col, valign: "middle" });
      T(s, t, { x: x + 0.2, y: 5.6, w: 1.75, h: 0.9, fontSize: 12 });
    });
    note(s, "積み上げは強調したい系列を下に置き、強調の色の濃淡で。残りは灰の濃淡。出典：架空のリース会社3社の聞き取り（2026年9〜10月）");
  }

  // 横棒を2つ並べる：意味の色で分ける
  {
    const s = await kit.content("法人の判断：CO2の目標で選び、充電の設備でためらう");
    lead(s, "リース会社3社の法人のお客様への聞き取り（複数回答、%）");
    const half = (x, head, color, labels, values) => {
      T(s, head, { x, y: 1.95, w: 5.95, h: 0.4, fontSize: 15, bold: true, color });
      s.addChart(pres.charts.BAR, [{ name: head, labels, values }], {
        x, y: 2.35, w: 5.95, h: 3.0, barDir: "bar", ...chartBase(), barGapWidthPct: 45, catAxisOrientation: "maxMin",
        chartColors: [color], valAxisMaxVal: 85, dataLabelPosition: "outEnd", dataLabelFormatCode: '0"%"',
      });
    };
    half(M, "電動車を選ぶ理由", HEX.good, ["CO2の削減目標", "燃料代の削減", "取引先からの求め", "社員の評判"], [71, 58, 34, 12]);
    half(6.88, "電動車をためらう理由", HEX.caution, ["充電の設備の工事と費用", "1回の充電で走れる距離", "中古で売る時の値段の読めなさ"], [66, 49, 41]);
    box(s, M, 5.6, CW, 1.0, HEX.accentPale);
    T(s, [{ text: "示唆：", options: { bold: true, color: HEX.accent } }, { text: "ためらう理由の1位「充電の設備」と3位「中古の値段」は、どちらも当社の周りのサービス（充電の設備・電池の診断）で答えられる" }],
      { x: M + 0.2, y: 5.6, w: CW - 0.4, h: 1.0, fontSize: 14, valign: "middle" });
    note(s, "2つのグラフは同じ目盛り（0〜85%）でそろえる。良い面と気を付ける面を、意味の色で分ける。出典：架空の聞き取り（2026年9〜10月）");
  }

  // 前後の2本＋伸び率の列
  {
    const s = await kit.content("周りの市場：充電の設備と車両の管理が年20%以上伸びる");
    lead(s, "当社に関係が深い4つの市場（億円）");
    const labels = ["充電の設備", "車両の管理", "カーシェア（法人）", "電池の診断"];
    s.addChart(pres.charts.BAR, [
      { name: "2026年度（見込み）", labels, values: [620, 410, 280, 35] },
      { name: "2027年度（予測）", labels, values: [760, 500, 300, 55] },
    ], {
      x: M, y: 1.9, w: 7.9, h: 4.75, barDir: "col", ...chartBase(), barGapWidthPct: 55, barOverlapPct: -5,
      chartColors: [HEX.muted, HEX.accent], valAxisMaxVal: 850, dataLabelPosition: "outEnd", showLegend: true, legendPos: "t",
    });
    [["+23%", "充電の設備", "マンション・事業所への設置が増える", HEX.good], ["+22%", "車両の管理", "電動車の充電・電池を見る機能が要る", HEX.good], ["+7%", "カーシェア（法人）", "社用車を減らす会社が少しずつ増える", HEX.sub], ["+57%", "電池の診断", "まだ小さいが、中古の値段を決める元になる", HEX.good]].forEach((r, i) => {
      const y = 1.95 + i * 1.2;
      box(s, 8.8, y, 4.03, 1.05, HEX.pale);
      T(s, r[0], { x: 8.95, y, w: 1.35, h: 1.05, fontSize: 24, bold: true, color: r[3], valign: "middle" });
      T(s, r[1], { x: 10.35, y: y + 0.12, w: 2.4, h: 0.35, bold: true });
      T(s, r[2], { x: 10.35, y: y + 0.47, w: 2.4, h: 0.55, fontSize: 11 });
    });
    note(s, "前後の比べは、前＝灰・後＝強調の色。伸び率の列はグラフと同じ並び。伸びが小さいもの（+7%）は灰。出典：架空の調査会社の市場規模の推計（2026年8月）");
  }

  // 散布図
  {
    const s = await kit.content("社用車が多い会社ほど、電動化が進んでいる");
    lead(s, "法人のお客様24社の、社用車の台数とBEV・PHEVの割合（2026年9月）");
    const xs = [12, 18, 25, 30, 40, 45, 55, 60, 70, 85, 95, 110, 120, 140, 160, 180, 210, 240, 260, 300, 340, 380, 420, 480];
    const ys = [3, 8, 5, 10, 7, 12, 9, 15, 11, 14, 18, 20, 16, 24, 22, 28, 25, 31, 35, 30, 38, 34, 41, 44];
    const axisTitle = { valAxisTitleFontSize: 11, valAxisTitleColor: HEX.sub, valAxisTitleFontFace: "+mn-lt", catAxisTitleFontSize: 11, catAxisTitleColor: HEX.sub, catAxisTitleFontFace: "+mn-lt" };
    s.addChart(pres.charts.SCATTER, [{ name: "社用車の台数", values: xs }, { name: "BEV・PHEVの割合", values: ys }], {
      x: M, y: 1.9, w: 8.3, h: 4.75, ...chartBase(), lineSize: 0, lineDataSymbol: "circle", lineDataSymbolSize: 10, chartColors: [HEX.accent],
      showValue: false, valAxisHidden: false, valGridLine: { color: HEX.line, size: 0.5 }, valAxisMaxVal: 50, catAxisMaxVal: 500,
      showValAxisTitle: true, valAxisTitle: "BEV・PHEVの割合（%）", showCatAxisTitle: true, catAxisTitle: "社用車の台数（台）", ...axisTitle,
      catAxisLabelFontSize: 10, catAxisLabelColor: HEX.sub,
    });
    card(s, { x: 9.2, y: 1.9, w: 3.63, h: 2.3, head: "読み取れること", color: HEX.accent, fill: HEX.accentPale, bodySize: 12,
      body: [B("100台を超えると、ほぼ全社で15%以上"), B("台数が多い会社は充電の設備を自社で持てる", true)] });
    card(s, { x: 9.2, y: 4.4, w: 3.63, h: 2.25, head: "当社への意味", color: HEX.base, bodySize: 12,
      body: [B("まず100台以上の会社から声をかける"), B("100台未満は充電の設備の共同利用とセットで", true)] });
    note(s, "散布図は点を1色で。軸の名前と単位を必ず書く。2つの量の関係を見せたい時に使う。出典：架空の聞き取り（24社）");
  }

  // ヒートマップ（表の濃淡）
  {
    const s = await kit.content("電動化は、首都圏のリース・物流が先行している");
    lead(s, "地域×業種ごとの社用車のBEV・PHEVの割合（2026年9月、%）");
    const regions = ["首都圏", "中部", "近畿", "九州", "東北", "北海道"];
    const inds = ["リース", "物流", "小売", "建設", "製造", "介護"];
    const v = [[41, 33, 30, 22, 15, 9], [36, 28, 25, 18, 11, 6], [24, 19, 17, 12, 8, 5], [15, 13, 11, 8, 6, 3], [21, 26, 16, 10, 7, 4], [18, 12, 13, 9, 5, 2]];
    const rows = [[TH(""), ...regions.map((r) => TH(r))]];
    inds.forEach((ind, i) => rows.push([TD(ind, { bold: true, align: "center" }), ...v[i].map((n) => TD(String(n), { align: "center", bold: heatWhite(n), fill: { color: heatShade(n) }, color: heatWhite(n) ? "FFFFFF" : HEX.text }))]));
    s.addTable(rows, tableOpts(M, 1.95, 8.4, [1.4, 1.17, 1.17, 1.17, 1.17, 1.17, 1.15], { rowH: 0.62, fontSize: 15, border: { type: "solid", pt: 2, color: "FFFFFF" } }));
    T(s, "割合", { x: M, y: 6.4, w: 0.6, h: 0.3, fontSize: 11, color: HEX.sub, valign: "middle" });
    const st = kit.cfg.colors.heatmap_steps;
    st.forEach(([t, col], i) => {
      const next = st[i + 1]?.[0];
      box(s, 1.1 + i * 1.25, 6.43, 0.3, 0.25, col, HEX.line);
      T(s, next ? `${t}〜${next - 1}%` : `${t}%以上`, { x: 1.45 + i * 1.25, y: 6.4, w: 0.85, h: 0.3, fontSize: S.note, color: HEX.sub, valign: "middle" });
    });
    card(s, { x: 9.3, y: 1.95, w: 3.53, h: 2.15, head: "先行している所", color: HEX.accent, fill: HEX.accentPale, bodySize: 12,
      body: [B("首都圏・中部のリースと物流が30%を超える"), B("東北の物流（26%）は地域の補助金の効果", true)] });
    card(s, { x: 9.3, y: 4.3, w: 3.53, h: 2.15, head: "遅れている所", color: HEX.caution, fill: HEX.cautionPale, bodySize: 12,
      body: [B("介護・製造は全地域で15%未満"), B("北海道は冬の走れる距離が理由", true)] });
    note(s, "ヒートマップは表のセルを1色の濃淡で塗る。段は5つまで、凡例を必ず付ける。濃い段は白の字。出典：架空の聞き取り（2026年9月）", 6.85);
  }

  // ───────── 2 次のステップ（アイコン）
  kit.chapter(2, "次のステップ", "当社が来月までに決めること\n（この章はアイコンの見本：題の横の丸・カードの頭の丸・意味と色の決まり）");

  {
    const s = await kit.content("次のステップ：11月中に3つを決める", { icon: ICON.next });
    lead(s, "どれも12月の経営会議に諮るための下ごしらえ");
    const st = [
      { ic: ICON.data, h: "100台以上の法人を洗い出す", b: [B("取引のある法人のうち、社用車100台以上の会社の一覧を作る"), B("担当：営業企画部", true)], when: "11月第2週" },
      { ic: ICON.money, h: "充電の設備のセット価格を決める", b: [B("車両の管理と充電の設備をまとめた月額の価格の案を3つ"), B("担当：事業開発部", true)], when: "11月第3週" },
      { ic: ICON.people, h: "電池の診断の組む相手を決める", b: [B("診断の技術を持つ2社と話し、組むかどうかを決める"), B("担当：事業開発部", true)], when: "11月第4週" },
    ];
    for (let i = 0; i < st.length; i++) {
      const x = M + i * 4.18, y = 2.0, w = 3.95, h = 3.7;
      box(s, x, y, w, h, HEX.pale);
      await iconCircle(s, st[i].ic, x + 0.25, y + 0.25, 0.75);
      T(s, st[i].when, { x: x + 1.2, y: y + 0.25, w: w - 1.4, h: 0.75, fontSize: 14, bold: true, color: HEX.sub, valign: "middle" });
      T(s, st[i].h, { x: x + 0.25, y: y + 1.25, w: w - 0.5, h: 0.8, fontSize: 17, bold: true });
      T(s, st[i].b, { x: x + 0.25, y: y + 2.15, w: w - 0.5, h: h - 2.3, paraSpaceAfter: 6 });
      if (i < st.length - 1) arrow(s, x + w + 0.02, y + h / 2, 0.2);
    }
    note(s, "題の横のアイコンは、そのページの種類（次のステップ＝道）を示す。帯の中は白い丸。カードの頭のアイコンは中身の種類（データ・お金・人）で、14枚目の決まりと同じもの");
  }

  {
    const s = await kit.content("上期の結果：目標4つのうち、2つを達成"); // 題の横にも置くと6個になり上限（5個）を超えるので置かない
    lead(s, "法人向けの電動車の取り組み、上期（2026年4〜9月）の結果");
    const ks = [
      { ok: true, h: "法人の契約台数", v: "1,240台", t: "目標 1,000台" },
      { ok: true, h: "BEV・PHEVの割合", v: "31%", t: "目標 25%" },
      { ok: false, h: "充電の設備の受注", v: "18件", t: "目標 30件" },
      { ok: false, h: "電池の診断の試し", v: "0社", t: "目標 2社" },
    ];
    for (let i = 0; i < ks.length; i++) {
      const k = ks[i], ic = k.ok ? ICON.done : ICON.miss, x = M + i * 3.13, y = 2.0, w = 2.9, h = 3.0;
      box(s, x, y, w, h, k.ok ? HEX.goodPale : HEX.badPale);
      await iconCircle(s, ic, x + 0.2, y + 0.2, 0.55);
      T(s, k.ok ? "達成" : "未達", { x: x + 0.9, y: y + 0.2, w: 1.5, h: 0.55, fontSize: 14, bold: true, color: ic.color, valign: "middle" });
      T(s, k.h, { x: x + 0.2, y: y + 0.95, w: w - 0.4, h: 0.4, fontSize: 14, bold: true });
      T(s, k.v, { x: x + 0.2, y: y + 1.4, w: w - 0.4, h: 0.85, fontSize: 36, bold: true, color: ic.color, valign: "middle" });
      T(s, k.t, { x: x + 0.2, y: y + 2.35, w: w - 0.4, h: 0.4, fontSize: 12, color: HEX.sub });
    }
    box(s, M, 5.25, CW, 1.3, HEX.pale);
    await iconCircle(s, ICON.risk, M + 0.2, 5.5, 0.8);
    T(s, [{ text: "気を付けること：", options: { bold: true, color: HEX.caution } }, { text: "充電の設備は、マンションの管理組合の合意に3か月以上かかる。下期は事業所（工場・営業所）への設置から先に取る" }],
      { x: 1.75, y: 5.25, w: 10.9, h: 1.3, fontSize: 14, valign: "middle" });
    note(s, "達成＝チェック、未達＝×、注意＝三角。意味が同じなら、どのページでも同じアイコンと色");
  }

  {
    const s = await kit.content("アイコンの決まり：意味ごとに1つ、色も固定する");
    kit.allowManyIcons(s); // 一覧のページなので数の上限を見ない
    box(s, M, 1.35, CW, 0.45, HEX.base);
    [["アイコン", M, 1.4], ["意味", 1.9, 3.6], ["色の役目", 5.5, 1.6], ["使う所", 7.1, 5.73]].forEach(([t, x, w]) => T(s, t, { x, y: 1.35, w, h: 0.45, bold: true, color: "FFFFFF", align: "center", valign: "middle" }));
    const keys = Object.keys(ICON);
    for (let i = 0; i < keys.length; i++) {
      const ic = ICON[keys[i]], y = 1.8 + i * 0.54;
      if (i % 2 === 1) box(s, M, y, CW, 0.54, HEX.pale);
      await iconCircle(s, ic, 1.0, y + 0.06, 0.42);
      T(s, ic.name, { x: 2.0, y, w: 3.4, h: 0.54, bold: true, valign: "middle" });
      T(s, ic.colorKey, { x: 5.5, y, w: 1.6, h: 0.54, align: "center", valign: "middle", color: ic.color, bold: true });
      T(s, ic.where, { x: 7.3, y, w: 5.4, h: 0.54, fontSize: 12, valign: "middle" });
    }
    note(s, `置く所は2つだけ：題の横（ページの種類）と、カードの頭（中身の種類）。1枚に${kit.cfg.icon_rules.max_per_slide}個まで。飾りのためのアイコンは置かない`, 6.75);
  }

  // ───────── 3 当社の打ち手（項目が7つ）
  kit.chapter(3, "当社の打ち手", "電動化の追い風を、当社の周りのサービスでとらえる7つの打ち手\n（この章は項目が7つの時の見本：説明が1行なら表、区切りに意味があれば2段）");
  const acts = [
    { h: "充電の設備とセットで売る", b: "車両の管理に充電の設備の工事と保守を付け、月額で売る", when: "すぐ", eff: "契約 +300台/年" },
    { h: "社用車100台以上から当たる", b: "電動化が速い大きい法人に、営業を集める", when: "すぐ", eff: "受注率 2倍" },
    { h: "電池の診断を小さく試す", b: "2社と組み、リース明けの車両で診断を試す", when: "すぐ", eff: "中古の値付けの根拠" },
    { h: "中古の買い取りの保証", b: "リース明けのBEVの買い取りの値段を、先に約束する", when: "すぐ", eff: "ためらいの3位を解く" },
    { h: "充電の設備の共同利用", b: "100台未満の会社向けに、近くの事業所の設備を分け合う", when: "来年度", eff: "小さい法人へ広げる" },
    { h: "補助金の申請の代行", b: "国と自治体の補助金の申請を、販売と一緒に引き受ける", when: "来年度", eff: "値引きの代わり" },
    { h: "値下げの圧力に備える", b: "車両の管理を月額の安い型と高い型に分ける", when: "来年度", eff: "解約を防ぐ" },
  ];

  // 説明が1行で足りる → 表
  {
    const s = await kit.content("打ち手は7つ：4つはすぐ、3つは来年度から");
    const rows = [[TH("#"), TH("打ち手", { align: "left" }), TH("中身", { align: "left" }), TH("始める時期"), TH("見込みの効果", { align: "left" })]];
    acts.forEach((a, i) => rows.push([TD(String(i + 1), { align: "center", bold: true }), TD(a.h, { bold: true }), TD(a.b), TD(a.when, { align: "center", bold: true, color: a.when === "すぐ" ? HEX.accent : HEX.sub }), TD(a.eff)]));
    s.addTable(rows, tableOpts(M, 1.4, CW, [0.5, 3.1, 5.3, 1.3, 2.13], { rowH: 0.66 }));
    note(s, `表：${kit.cfg.layout_rules.many_items.table_when}時。一覧で比べられ、1枚に収まる`);
  }

  // 区切りに意味がある → 2段（上4・下3）
  {
    const s = await kit.content("打ち手は7つ：上の4つはすぐ、下の3つは来年度から");
    const put = (a, i, x, y, w, h, now) => {
      box(s, x, y, w, h, now ? HEX.accentPale : HEX.pale);
      numCircle(s, i + 1, x + 0.18, y + 0.18, 0.42, now ? HEX.accent : HEX.sub, 13);
      T(s, a.h, { x: x + 0.72, y: y + 0.13, w: w - 0.9, h: 0.55, fontSize: 14, bold: true, valign: "middle" });
      T(s, a.b, { x: x + 0.18, y: y + 0.8, w: w - 0.36, h: 0.85, fontSize: 12 });
      T(s, a.eff, { x: x + 0.18, y: y + h - 0.45, w: w - 0.36, h: 0.32, fontSize: 12, bold: true, color: now ? HEX.accent : HEX.sub });
    };
    T(s, "すぐ始める", { x: M, y: 1.25, w: 4, h: 0.4, fontSize: 14, bold: true, color: HEX.accent, valign: "middle" });
    acts.slice(0, 4).forEach((a, i) => put(a, i, M + i * 3.13, 1.7, 2.9, 2.2, true));
    T(s, "来年度から", { x: M, y: 4.05, w: 4, h: 0.4, fontSize: 14, bold: true, color: HEX.sub, valign: "middle" });
    acts.slice(4).forEach((a, i) => put(a, i + 4, M + i * 4.18, 4.5, 3.95, 2.2, false));
    note(s, `2段：${kit.cfg.layout_rules.many_items.two_rows_when}時。上の段を多くし（7つなら上4・下3）、下の段は幅を広げて左右の端を上とそろえる`, 6.82);
  }

  await kit.finish(OUT);
  console.log("wrote", OUT);
})();
