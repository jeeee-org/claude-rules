# このリポでの作業

マークダウンからPPTXを作るスライドの型。使い方と入れ方は`README.md`。

- 資料を作る頼み（「このマークダウンをスライドに」）は、スキル`md-to-slides`（`.agents/skills/md-to-slides/SKILL.md`）の手順どおりに進める。
- 型を直す・デザインや色の組を足す・道具やテストを直す頼みは、スキル`slide-kit-maintain`（`.agents/skills/slide-kit-maintain/SKILL.md`）の手順どおりに進める。
- スキルの正本は`.claude/skills/`。`.agents/skills/`は写しなので直接直さず、正本を直して`node tools/スキルを揃える.js`で写す。
- `node_modules`が無ければ、リポの直下で`npm ci`を1回流す。
- 作業の出力は`out/`に置く（gitに入らない）。
