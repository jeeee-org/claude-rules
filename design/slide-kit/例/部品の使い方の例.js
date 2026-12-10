// 組み方の部品（cardsRow・stepsRow・table・bar・pairs・sources・asks など）だけで書いた、短い資料の例（26枚）。gantt・timeline・waterfall・notesColumn・flow・orgTree・line・donut・scatter・compare・progress・iconList・qa・statement・closing も使う。
// kit.part で章の名前を帯の見出しの上に出す（中扉は置かない）。
// 題材は架空：社内のヘルプデスクの上期の振り返り。数字はすべて架空。
// 実行：NODE_PATH=<node_modules> node 例/部品の使い方の例.js 出力.pptx [設定.yaml]
const path = require("path");
const OUT = process.argv[2] || "example.pptx";
const kit = require(path.join(__dirname, "..", "スライドの部品.js"))(process.argv[3] || path.join(__dirname, "..", "スライドの設定.yaml"));
const { lead, note, AREA, split } = kit;

(async () => {
  // 1 表紙
  kit.cover("ヘルプデスクの上期の振り返り", "2026年4〜9月｜情報システム部\n数字はすべて架空");

  // 2 要点：箱なしの大きな数字4つ＋下の帯（資料の結論を言うページなので帯を置く）
  // 章の名前：ここから後の本文のページの帯に、見出しの上に小さく出る
  kit.part("1. 上期の結果");
  {
    const s = await kit.content("要点：問い合わせは2割減り、解決の速さも上がった", { icon: kit.ICON.point });
    lead(s, "自分で解ける案内（よくある質問・チャットの自動応答）を増やした効果");
    kit.bigNumbers(s, [
      { label: "問い合わせの件数", value: "−21%", sub: "月 4,200件 → 3,300件", tone: "good" },
      { label: "その日のうちの解決", value: "78%", sub: "前期 61%", tone: "good" },
      { label: "自動応答で解決", value: "34%", sub: "目標 40%", tone: "bad" },
      { label: "満足度（5段階）", value: "4.2", sub: "前期 3.9", tone: "accent" },
    ], { y: AREA.top() + 0.2, h: 2.2 });
    await kit.callout(s, { label: "下期の焦点", text: "自動応答の解決率を40%へ。答えられなかった質問の上位20件から、案内を書き足す", icon: "next", y: 4.8, h: 1.1 });
    note(s, "出典：架空のヘルプデスクの記録（2026年4〜9月）");
  }

  // 3 縦棒（強調は最後の1本）＋右にカード2枚
  {
    const s = await kit.content("件数は6か月続けて減り、9月は3,300件");
    lead(s, "月ごとの問い合わせの件数（件）");
    const { left, right } = split("wide");
    kit.bar(s, { labels: ["4月", "5月", "6月", "7月", "8月", "9月"], values: [4200, 4050, 3800, 3650, 3420, 3300], ...left, y: AREA.top(), h: 4.4, title: "問い合わせの件数", target: { value: 3500, label: "上期の目標 3,500件" } });
    await kit.cardsRow(s, [{ head: "減った訳", body: ["よくある質問を120本に", "パスワードの再設定を自分でできる形に"], tone: "good" }], { ...right, y: 1.9, h: 2.2 });
    await kit.cardsRow(s, [{ head: "気を付けること", body: ["10月は人事の異動で毎年増える"], tone: "caution" }], { ...right, y: 4.3, h: 2.2 });
    note(s, "強調は最新の1本だけ。点線は目安・目標の値（target）。出典：架空の記録");
  }

  // 4 横棒（大きい順）＋右に表
  {
    const s = await kit.content("問い合わせの3割はパスワードとアカウント");
    lead(s, "9月の問い合わせの内訳（件）");
    const { left, right } = split("half");
    kit.bar(s, { labels: ["パスワード・アカウント", "PC・周辺機器", "メール・予定表", "ネットワーク", "その他"], values: [990, 760, 610, 480, 460], highlight: [0], horizontal: true, ...left, y: 1.95, h: 4.5 });
    kit.table(s, {
      header: ["種類", "件数", "前期比"],
      rows: [["パスワード・アカウント", "990", { text: "−35%", tone: "good" }], ["PC・周辺機器", "760", { text: "−8%", tone: "good" }], ["メール・予定表", "610", { text: "+4%", tone: "bad" }], ["ネットワーク", "480", { text: "−12%", tone: "good" }], ["その他", "460", { text: "−2%", tone: "good" }]],
      ...right, y: 2.0, colW: [2.9, 1.5, 1.6], numberCols: [1, 2], highlightRows: [0], rowH: 0.55,
    });
    note(s, "横棒は大きい順に上から。表の強調の行はグラフの強調と同じ項目");
  }

  // 5 前後の2本
  {
    const s = await kit.content("待ち時間は、どの窓口でも半分以下に");
    lead(s, "窓口ごとの、受け付けから最初の返事までの時間（分）");
    kit.bars(s, { labels: ["電話", "チャット", "メール", "窓口"], series: [{ name: "前期", values: [12, 9, 95, 15] }, { name: "上期", values: [5, 2, 40, 7] }], x: kit.M, y: 1.9, w: kit.CW, h: 4.7 });
    note(s, "前＝灰、後＝強調の色");
  }

  // 6 何が増減させたか → 増減の滝（waterfall）＋右に番号つきの注釈（名前の①②と結ぶ）。件数は減るのが良いので lowerIsBetter（減る段が緑）
  {
    const s = await kit.content("件数が900件減った分の6割は、パスワードの再設定");
    lead(s, "4月から9月への、月の問い合わせの件数の増減（件）");
    const { left, right } = split("wide");
    kit.waterfall(s, { start: { label: "4月", value: 4200 }, steps: [{ label: "①パスワード", value: -530 }, { label: "PC・周辺機器", value: -70 }, { label: "②メール・予定表", value: 25 }, { label: "ネットワーク", value: -65 }, { label: "その他", value: -260 }], end: { label: "9月", value: 3300 }, ...left, y: AREA.top(), h: 4.4, min: 2500, lowerIsBetter: true });
    kit.notesColumn(s, [
      { head: "再設定を自分で", body: "7月から、利用者が自分で再設定できる形にした", tone: "good" },
      { head: "メールだけ増えた", body: "9月12日の障害の問い合わせが入っている", tone: "bad" },
    ], { ...right, y: AREA.top() + 0.2, rowH: 1.4 });
    note(s, "棒の下の端は2,500件（0からではない）。名前の①②は、右の注釈の番号と同じ。出典：架空の記録");
  }

  // 7 時刻の流れ → timeline（要の出来事に key）
  {
    const s = await kit.content("9月12日のメールの障害は、知らせるまでに50分かかった");
    kit.timeline(s, [
      { time: "08:40", text: "メールの送受信が遅れ始める" },
      { time: "08:55", text: "ヘルプデスクに最初の問い合わせ" },
      { time: "09:10", text: "問い合わせが20件を超え、障害と判断", key: true, tone: "bad" },
      { time: "09:30", text: "全社への知らせ（チャット）", key: true },
      { time: "10:15", text: "メールの会社の側で原因が分かる" },
      { time: "11:40", text: "送受信が元に戻る" },
      { time: "12:00", text: "全社へ戻ったことを知らせる" },
    ], { y: AREA.top(false), rowH: 0.5 });
    await kit.callout(s, { label: "示唆", text: "障害と判断してから知らせるまでの20分を、下期は10分にする", tone: "bad", icon: "time", y: 5.2, h: 1.0 });
  }

  // 8 記録によって値が違う数字 → sources（違う訳を添える。use は元ネタがどちらを使うと決めている時だけ。2つ目は並べるだけ）
  {
    const s = await kit.content("問い合わせの件数は、記録によって月に約300件違う");
    lead(s, "9月の問い合わせの件数は、この資料では受付の記録の値を使う");
    kit.sources(s, [
      { name: "9月の問い合わせ", a: { value: "3,300件", from: "受付の記録（チケット）" }, b: { value: "3,010件", from: "電話の記録" }, why: "電話の記録はチャット・メールを数えない。チケットは同じ人の2回目も1件に数える", use: "a" },
      { name: "その日のうちの解決", a: { value: "78%", from: "受付の記録（閉じた時刻）" }, b: { value: "71%", from: "利用者アンケート" }, why: "アンケートは答えた人（412人）だけ。解決したと感じたかを聞いている" },
    ], { y: AREA.top(), labels: ["受付の記録", "ほかの記録"], rowH: 1.8 });
    note(s, "ほかの資料と比べる時は、どちらの記録の値かをそろえる。どちらの値を使うかは、元の資料の決めに合わせる。出典：架空の記録");
  }

  kit.part("2. 下期の打ち手");
  // 9 順番のある段（4つまで横）
  {
    const s = await kit.content("自動応答の流れ：答えられない時は人へつなぐ");
    await kit.stepsRow(s, [
      { head: "質問を受ける", body: "チャットで、言葉のまま受け付ける" },
      { head: "案内を探す", body: "よくある質問120本から近いものを3つ出す" },
      { head: "解けたか聞く", body: "「解決した」を押せば終わり" },
      { head: "人へつなぐ", body: "解けない時は、やり取りごと担当へ渡す", tone: "good" },
    ], { y: AREA.top(false), h: 2.4 });
    kit.table(s, { header: ["段", "上期の数", "割合"], rows: [["受けた質問", "5,100", "100%"], ["案内で解けた", "1,730", "34%"], ["人へつないだ", "3,370", "66%"]], y: 4.1, colW: [5, 3.6, 3.73], numberCols: [1, 2] });
  }

  // 10 同格の5つ以上・区切りに意味がある → 2段
  {
    const s = await kit.content("下期の打ち手は5つ：3つはすぐ、2つは1月から");
    await kit.twoRows(s, [
      { head: "答えられない質問を足す", body: "上位20件の案内を書く", tone: "accent", number: 1 },
      { head: "異動の時期の案内", body: "10月の前に手順を配る", tone: "accent", number: 2 },
      { head: "電話の受付時間の見直し", body: "朝の30分を前へずらす", tone: "accent", number: 3 },
    ], [
      { head: "新しいPCの受け取りを予約制に", body: "窓口の混雑を減らす", tone: "muted", number: 4 },
      { head: "満足度の聞き方を変える", body: "解決の直後に1問だけ", tone: "muted", number: 5 },
    ], { labels: ["すぐ始める", "1月から"], h: 2.1 });
  }

  // 11 日程 → 日程の横帯（gantt）。期限は deadline の縦の線
  {
    const s = await kit.content("5つの打ち手は、3月末までに全部を始める");
    lead(s, "下期の打ち手の日程（2026年10月〜2027年3月）");
    kit.gantt(s, {
      periods: ["10月", "11月", "12月", "1月", "2月", "3月"],
      rows: [
        { name: "答えられない質問を足す", start: 0, end: 1, label: "20本ずつ" },
        { name: "異動の時期の案内", start: 0, end: 0, label: "配る" },
        { name: "電話の受付時間の見直し", start: 1, end: 2, label: "試して決める" },
        { name: "PCの受け取りを予約制に", start: 3, end: 5, label: "準備と始め", tone: "muted" },
        { name: "満足度の聞き方を変える", start: 3, end: 4, label: "1問に", tone: "muted" },
      ],
      deadline: { at: 5, text: "3月末までに全部" },
      y: AREA.top(), rowH: 0.62,
    });
    note(s, "薄い色は1月から始める2つ");
  }

  // 12 懸念と対策が対になる → pairs（左から右へ矢印）
  {
    const s = await kit.content("打ち手の懸念は3つ。どれも10月中に手を打つ");
    kit.pairs(s, [
      { left: "案内を増やすと、古い案内が残って迷う", right: "1本ごとに見直す日を決め、半年で見直す" },
      { left: "自動応答で解けず、利用者が待たされる", right: "2回解けなければ、すぐ担当へつなぐ" },
      { left: "異動の時期に、窓口が混む", right: "9月末に手順を配り、10月の初めは2人増やす" },
    ], { y: AREA.top(false), labels: ["懸念", "対策"], rowH: 1.3 });
  }

  // 13 流れ図（flow）：分かれ道のある流れ。col・row の格子に箱を置き、矢印でつなぐ
  {
    const s = await kit.content("自動応答で2回解けなければ、すぐ担当へつなぐ");
    lead(s, "問い合わせの流れ（下期から）");
    kit.flow(s, {
      nodes: [
        { id: "in", text: "問い合わせ", col: 0, row: 0, kind: "end" },
        { id: "bot", text: "自動応答が答える", col: 1, row: 0 },
        { id: "ok", text: "解けたか", col: 2, row: 0, kind: "decision" },
        { id: "done", text: "解決", col: 3, row: 0, kind: "end" },
        { id: "twice", text: "2回目か", col: 2, row: 1, kind: "decision" },
        { id: "staff", text: "担当が電話で答える", col: 3, row: 1, tone: "accent" },
        { id: "wait", text: "担当の待ち（受付済み）", col: 2, row: 2, kind: "state" },
      ],
      edges: [
        { from: "in", to: "bot" }, { from: "bot", to: "ok" }, { from: "ok", to: "done", label: "はい" },
        { from: "ok", to: "twice", label: "いいえ" }, { from: "twice", to: "bot", label: "1回目" },
        { from: "twice", to: "staff", label: "2回目" }, { from: "staff", to: "wait" },
      ],
      y: AREA.top(), h: 3.1,
    });
    await kit.callout(s, { label: "変えた所", text: "前は3回まで自動応答に戻していた。2回で担当へつなぎ、待たせる時間を短くする", icon: "time", y: 5.6, h: 0.9 });
  }

  // 14 組織図（orgTree）：上下の関係。2段目は横に、3段目は2段目の下に縦に並ぶ
  {
    const s = await kit.content("下期は窓口を2つの班に分け、自動応答の班を新しく置く", { icon: kit.ICON.people });
    lead(s, "案内を書く人と、答えられなかった質問の記録を見る人を分け、自動応答の解決率を上げる");
    kit.orgTree(s, {
      name: "情報システム部", sub: "部長",
      children: [
        { name: "窓口の班", sub: "6人", children: [{ name: "電話", sub: "4人" }, { name: "メール", sub: "2人" }] },
        { name: "自動応答の班", sub: "新設・3人", tone: "good", children: [{ name: "案内を書く", sub: "2人" }, { name: "記録を見る", sub: "1人" }] },
        { name: "端末の班", sub: "4人", tone: "muted" },
      ],
    }, { y: AREA.top(), h: 4.2 });
    note(s, "人数は10月1日時点の予定。異動で変わることがある");
  }

  kit.part("3. 次のステップとお願い");
  // 15 次のステップ
  {
    const s = await kit.content("次のステップ：10月中に案内20本を書き足す", { icon: kit.ICON.next });
    await kit.cardsRow(s, [
      { head: "上位20件を選ぶ", body: ["答えられなかった質問の記録から", "担当：ヘルプデスク"], icon: "data" },
      { head: "案内を書く", body: ["1本30分、2人で分ける", "担当：ヘルプデスク"], icon: "time" },
      { head: "効き目を見る", body: ["11月の自動応答の解決率で", "担当：情報システム部"], icon: "people" },
    ], { y: AREA.top(false), h: 2.4 });
    // 下半分を空けない：いつまでに・誰が、の帯で締める
    await kit.callout(s, { label: "期限", text: "10月31日までに20本を公開し、11月の定例で解決率を報告する（情報システム部）", icon: "time", y: 4.1, h: 1.1 });
  }

  // 16 お願い → asks（誰に・何を・いつまで。一番大事な行に key）
  {
    const s = await kit.content("お願い：10月20日までに、各部の異動の予定を");
    lead(s, "下期の打ち手を進めるために、関係する部にお願いしたいこと");
    kit.asks(s, [
      { who: "人事部", what: "10月の異動の人数と日付を、部ごとに知らせる", when: "10月20日", key: true },
      { who: "各部の窓口の担当", what: "よくある質問の上位20件の案内を読み、誤りを知らせる", when: "10月27日" },
      { who: "総務部", what: "10月の初めの2週間、窓口の席を2つ貸す", when: "9月30日" },
      { who: "情報システム部", what: "11月の定例で、自動応答の解決率を報告する", when: "11月の定例" },
    ], { y: AREA.top(), rowH: 0.85 });
    note(s, "返す先はどれも情報システム部のヘルプデスク（内線4120）。人事部の分が遅れると、10月の増員が決められない。一番大事な行（人事部）は地色で強調");
  }

  // 17 折れ線（推移を2本で比べる。強調は1本）
  kit.part("4. 表とグラフの種類");
  {
    const s = await kit.content("自動応答の解決率は6か月で18%から34%へ");
    lead(s, "月ごとの解決の割合（%）");
    const { left, right } = split("wide");
    kit.line(s, { labels: ["4月", "5月", "6月", "7月", "8月", "9月"], series: [{ name: "自動応答で解決", values: [18, 22, 25, 28, 31, 34] }, { name: "その日のうちの解決", values: [61, 64, 68, 71, 75, 78] }], highlight: 0, ...left, y: AREA.top(), h: 4.4, max: 100, min: 0 });
    await kit.cardsRow(s, [{ head: "伸びた訳", body: ["よくある質問を毎月20本ずつ足した", "答えの言い回しを直した"], tone: "good" }], { ...right, y: 1.9, h: 2.4 });
    note(s, "強調は1本だけ。ほかの線は灰。点が8つまでなら値を書く");
  }

  // 18 ドーナツ（構成比。真ん中に合計、右に凡例と割合）
  {
    const s = await kit.content("9月の問い合わせの半分近くはチャットから");
    lead(s, "9月の問い合わせの入り口の内訳（件）");
    const { left, right } = split("wide");
    kit.donut(s, { items: [{ label: "チャット", value: 1480 }, { label: "電話", value: 830 }, { label: "メール", value: 660 }, { label: "窓口", value: 330 }], highlight: [0], center: { value: "3,300", label: "9月の件数" }, unit: "件", ...left, y: AREA.top(), h: 4.4 });
    await kit.cardsRow(s, [{ head: "チャットが増えた", body: ["4月は3割だった", "自動応答の入り口もチャット"], tone: "accent" }], { ...right, y: 1.9, h: 2.4 });
    note(s, "強調は1つだけ。6つを超える時は小さいものを「その他」に");
  }

  // 19 2×2の象限（散布図に quadrants）
  {
    const s = await kit.content("打ち手の5つのうち、すぐやるのは2つ");
    lead(s, "下期の打ち手の、効果の見込みと手間（どちらも5段階）");
    kit.scatter(s, {
      points: [{ label: "答えられない質問を足す", x: 1.6, y: 4.5, key: true }, { label: "異動の時期の案内", x: 1.3, y: 3.8, key: true }, { label: "電話の受付時間の見直し", x: 3.4, y: 3.9 }, { label: "PCの受け取りを予約制に", x: 4.2, y: 2.6 }, { label: "満足度の聞き方を変える", x: 2.2, y: 1.6 }],
      xLabel: "手間 →", yLabel: "効果 →", xMin: 0.5, xMax: 5.5, yMin: 0.5, yMax: 5.5, split: { x: 3, y: 3 },
      quadrants: ["すぐやる", "計画してやる", "余裕があれば", "後回し"], x: kit.M, y: AREA.top(), w: 8.6, h: 4.3,
    });
    await kit.cardsRow(s, [{ head: "すぐやる2つ", body: ["10月から始める", "どちらも手間が小さく、効果が大きい"], tone: "accent" }], { x: 9.5, w: 3.33, y: 1.9, h: 2.4 });
    note(s, "強調の点（key）は資料の結論に関わるものだけ。点は12まで");
  }

  // 20 案の比べ表（○△×、推す案の列に地色）
  {
    const s = await kit.content("自動応答の仕組みは、B案（今の仕組みを広げる）を推す");
    lead(s, "自動応答の仕組みの3案の比べ");
    kit.compare(s, {
      options: ["A案 新しい製品", "B案 今の仕組みを広げる", "C案 外に任せる"],
      rows: [{ name: "費用（年）", marks: ["△", "◎", "×"] }, { name: "始められる時期", marks: ["4月", "11月", "1月"] }, { name: "答えの質", marks: ["◎", "○", "○"] }, { name: "運用の手間", marks: ["○", "○", "◎"] }, { name: "社内の記録との連携", marks: ["△", "◎", "×"] }],
      recommend: 1, y: AREA.top(), nameW: 2.8, rowH: 0.7,
    });
    note(s, "◎・○は良い（緑）、△は注意、×は悪い。推す案の列だけ地色");
  }

  // 21 達成率のバー（目標に対する実績）
  {
    const s = await kit.content("上期の目標4つのうち、届いたのは3つ");
    lead(s, "上期の目標と実績（縦の線が目標）");
    kit.progress(s, [
      { label: "問い合わせの件数の減り", value: 21, target: 15 },
      { label: "その日のうちの解決", value: 78, target: 75 },
      { label: "自動応答で解決", value: 34, target: 40 },
      { label: "満足度（5段階）", value: 4.2, target: 4.0, max: 5, unit: "" },
    ], { y: AREA.top() + 0.2, rowH: 0.9 });
    note(s, "届いた行は緑、届かない行は赤。目標が無い時は強調の色");
  }

  // 22 縦の並び（同格の項目で、説明がカードに入りきらない時。カードの横並びが続く時の替え）
  kit.part("5. 文のページの形");
  {
    const s = await kit.content("下期は、手のかかる問い合わせを4つの打ち手で減らす");
    lead(s, "問い合わせの種類ごとの打ち手（どれも10月から）");
    await kit.iconList(s, [
      { head: "異動の時期の案内", body: ["異動の2週間前に、PCの受け取りとアカウントの手続きを各部へ知らせる", "10月は毎年、問い合わせが3割増える"], icon: "time" },
      { head: "答えられない質問を足す", body: ["自動応答が答えられなかった質問の上位20件に、案内を書き足す"], icon: "data" },
      { head: "窓口の席を2つ増やす", body: ["10月の初めの2週間だけ。総務部から席を借りる"], icon: "people" },
      { head: "PCの受け取りを予約制に", body: ["受け取りの待ち時間（いまは平均25分）をなくす。1月から"], icon: "next" },
    ], { y: AREA.top(), rowH: 1.12 });
    note(s, "説明が2行あり、カード4枚だと字が詰まる時はこの形。順番に意味がある時は横の段・縦の段");
  }

  // 23 問いと答え（よくある質問・想定問答。4つ以上は2列）
  {
    const s = await kit.content("よくある質問：自動応答で解けない時は、そのまま人につながる");
    lead(s, "自動応答を広げるにあたって、各部から寄せられた質問");
    kit.qa(s, [
      { q: "自動応答で解けない時はどうなるか", a: "「人と話す」を押すと、その日の担当につながる。それまでのやり取りも引き継がれる" },
      { q: "夜や休みの日も使えるか", a: "自動応答は24時間使える。人につなぐのは平日の9時〜18時だけ" },
      { q: "答えが間違っていたら", a: "答えの下の「違う」を押す。ヘルプデスクが週に1回見直す" },
      { q: "部ごとの手続きにも答えるか", a: "いまは全社の手続きだけ。部ごとの手続きは、各部の窓口の担当が案内を書けば足せる" },
    ], { y: AREA.top() });
    note(s, "問いは1〜2行、答えは2〜3行まで。問いが5つ以上なら2列、7つ以上は2枚に");
  }

  // 24 大きな一文と根拠（言いたいことが1文で、グラフにする数が無いページ）
  {
    const s = await kit.content("下期の考え方：人が答える前に、自分で解ける形にする");
    kit.statement(s, {
      text: "問い合わせを受けてから速く答えるより、問い合わせなくて済む案内を先に用意する",
      points: [
        { head: "減らす方が効く", body: ["上期の2割減は、ほとんどが自分で解ける案内の効果", "速く答える工夫の効果は小さかった"] },
        { head: "答えの質は保つ", body: ["人に聞きたい人には、すぐ人につなぐ", "満足度4.0を下回ったら見直す"] },
        { head: "各部と一緒に書く", body: ["部ごとの手続きは各部の窓口の担当が書く", "ヘルプデスクは書き方をそろえる"] },
      ],
      y: AREA.top(false),
    });
    note(s, "大きな一文は3行まで。根拠は2〜4つ。数を見せたい時はグラフか大きな数字");
  }

  // 25 表の強調の列（推す案・今期など1列だけ）と、2つの表の横並び
  {
    const s = await kit.content("上期は、電話とチャットの両方で前期より速く答えた");
    lead(s, "窓口ごとの、前期と上期の比べ");
    const { left, right } = split("half");
    kit.table(s, {
      title: "最初の返事までの時間（分）", header: ["窓口", "前期", "上期"], rows: [["電話", "12", "5"], ["チャット", "9", "2"], ["メール", "95", "40"], ["窓口", "15", "7"]],
      ...left, y: AREA.top(), colW: [2.4, 1.8, 1.82], numberCols: [1, 2], highlightCols: [2], rowH: 0.55,
    });
    kit.table(s, {
      title: "満足度（5段階）", header: ["窓口", "前期", "上期"], rows: [["電話", "3.8", "4.1"], ["チャット", "3.6", "4.3"], ["メール", "3.4", "3.7"], ["窓口", "4.2", "4.4"]],
      ...right, y: AREA.top(), colW: [2.4, 1.8, 1.82], numberCols: [1, 2], highlightCols: [2], rowH: 0.55,
    });
    await kit.callout(s, { label: "示唆", text: "メールだけは40分かかる。下期はメールの受付をチャットへ寄せる", y: 5.6, h: 0.8 });
    note(s, "強調の列（highlightCols）は1つだけ。2つの表を並べる時は、同じ列の並びにそろえる");
  }

  // 26 結びの1枚（closing）：資料の結論を全面で。最後か、お願いの前に1枚だけ
  kit.closing("下期は自動応答の解決率を40%へ。\n鍵は、10月20日までの異動の予定", {
    points: [
      { head: "上期は2割減った", body: "自分で解ける案内を増やした効果。満足度も4.2に上がった" },
      { head: "残る課題は自動応答", body: "解決率は34%で、目標の40%に届かなかった" },
      { head: "下期の5つの打ち手", body: "3つは10月から、2つは1月から。3月末までに全部を始める" },
    ],
  });

  await kit.finish(OUT);
  console.log("wrote", OUT);
})();
