# design/ — デザインのスキルを育てる置き場

資料の見た目と文を作るスキルと型を、ここで育てる。`install.sh`は`skills/`と`hooks/`だけを配るので、ここに置いた物は各PC・各PJへは配られない。育って使えるようになった物から、`skills/`へ移すか、使いたいPJへ写す。

| 置き場 | 何を作るか | 中身 |
|---|---|---|
| `slide-kit/` | マークダウンから、決まった見た目のPPTX（とPDF）。安いモデルでも崩れにくいよう、見た目の値・形・中身を分けてある | 設定・デザイン・色の組・部品（pptxgenjs）・道具とテスト、スキル`md-to-slides`・`slide-kit-maintain`。使い方は`slide-kit/README.md` |
| `report-html/` | 縦に読み進める1枚のHTML（画面・ファイル・A4印刷で崩れない） | スキル`SKILL.md`、型`template.html`、画像で確認する`build.sh`とテスト |
| `ai-slop-fix/` | 人に読ませる日本語の文から、AIが書いたと分かる不自然さ（AIスロップ）を見つけて直す。機械の検査・メインのAI・別のAI（`agy`）の三重で見る | スキル`SKILL.md`、観点`観点.md`、語の表`語の表.tsv`、機械の検査`tools/slop_lint.py`、別のAIの精査`tools/cross_check.sh`とテスト |
| `report-pdf/` | 横長のページを並べたPDF（1ページ1つの図か表、頭に結論1文） | スキル`SKILL.md`、型`template.html`、PDFと画像にする`build.sh`とテスト |

## 使う

- PJで使う時は、スキルのフォルダをそのPJの`.claude/skills/<名前>/`（Codexは`.agents/skills/<名前>/`）へ写す。`slide-kit`はREADMEの「既存のプロジェクトに取り込む」の手順で取り込む。
- テスト：`slide-kit/`で`npm ci && npm test`、`report-html/test_build.sh`、`report-pdf/test_build.sh`（Chrome・poppler・Pillowが要る）、`ai-slop-fix/`で`python3 tools/test_slop_lint.py`と`bash tools/test_cross_check.sh`。
- `ai-slop-fix`は写さず、PJの`.claude/skills/ai-slop-fix`からこのフォルダへシンボリックリンクを張る（育てた分を1か所に集めるため）。

## 育て方

- 主に育てるのはデザイン（色・字・部品・並べ方）と、文の不自然さの観点・語の表。`ai-slop-fix`は直されたら`語の表.tsv`か`観点.md`に1件、`SKILL.md`の「たまった直し」に1行。直したら、`slide-kit`は`直した記録.md`に1行、`report-*`は`SKILL.md`の「たまった直し」に1行。
- 公開のリポなので、仕事の資料・人の名前・社内の言葉を入れない。見本の中身は架空にする。
