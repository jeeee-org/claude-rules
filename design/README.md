# design/ — デザインのスキルを育てる置き場

資料の見た目を作るスキルと型を、ここで育てる。`install.sh`は`skills/`と`hooks/`だけを配るので、ここに置いた物は各PC・各PJへは配られない。育って使えるようになった物から、`skills/`へ移すか、使いたいPJへ写す。

| 置き場 | 何を作るか | 中身 |
|---|---|---|
| `slide-kit/` | マークダウンから、決まった見た目のPPTX（とPDF）。安いモデルでも崩れにくいよう、見た目の値・形・中身を分けてある | 設定・デザイン・色の組・部品（pptxgenjs）・道具とテスト、スキル`md-to-slides`・`slide-kit-maintain`。使い方は`slide-kit/README.md` |
| `report-html/` | 縦に読み進める1枚のHTML（画面・ファイル・A4印刷で崩れない） | スキル`SKILL.md`、型`template.html`、画像で確認する`build.sh`とテスト |
| `report-pdf/` | 横長のページを並べたPDF（1ページ1つの図か表、頭に結論1文） | スキル`SKILL.md`、型`template.html`、PDFと画像にする`build.sh`とテスト |

## 使う

- PJで使う時は、スキルのフォルダをそのPJの`.claude/skills/<名前>/`（Codexは`.agents/skills/<名前>/`）へ写す。`slide-kit`はREADMEの「既存のプロジェクトに取り込む」の手順で取り込む。
- テスト：`slide-kit/`で`npm ci && npm test`、`report-html/test_build.sh`、`report-pdf/test_build.sh`（Chrome・poppler・Pillowが要る）。

## 育て方

- 主に育てるのはデザイン（色・字・部品・並べ方）。直したら、`slide-kit`は`直した記録.md`に1行、`report-*`は`SKILL.md`の「たまった直し」に1行。
- 公開のリポなので、仕事の資料・人の名前・社内の言葉を入れない。見本の中身は架空にする。
