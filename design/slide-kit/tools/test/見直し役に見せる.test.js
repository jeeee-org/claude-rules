const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs"), os = require("os"), path = require("path");
const { execFileSync } = require("child_process");
const pptxgen = require("pptxgenjs");

test("元ネタとスライドの文だけを見直し役に渡し、答えを指摘の表に書く", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "見直し-"));
  const md = path.join(dir, "in.md"), deck = path.join(dir, "deck.pptx"), out = path.join(dir, "指摘.md");
  const seen = path.join(dir, "seen.txt"), fake = path.join(dir, "fake.sh");
  fs.writeFileSync(md, "# 売上\n来期の売上は1,200億円の見込み。\n");
  const pres = new pptxgen();
  pres.addSlide().addText("来期の売上は1,200億円", { x: 0.5, y: 0.5, w: 8, h: 0.5 });
  await pres.writeFile({ fileName: deck });
  // 見直し役の代わり：受け取った頼みを残し、表を1行返す
  fs.writeFileSync(fake, `#!/bin/sh\necho "$@" > "${seen}.args"\ncat > "${seen}"\necho "| 枚目 | スライドの文 | 元ネタの文 | 種類 | 直し方 |"\necho "|---|---|---|---|---|"\necho "| 1 | 来期の売上は1,200億円 | 来期の売上は1,200億円の見込み。 | 言い過ぎ | 見込みを残す |"\n`);
  fs.chmodSync(fake, 0o755);
  const log = execFileSync("node", [path.join(__dirname, "..", "見直し役に見せる.js"), md, deck, out], { env: { ...process.env, CLAUDE_BIN: fake, SLIDE_REVIEW_MODEL: "sonnet", SLIDE_REVIEW_CMD: "" }, encoding: "utf8" });
  assert.match(log, /（1件）/);
  const prompt = fs.readFileSync(seen, "utf8");
  assert.match(prompt, /# 元ネタ[\s\S]*1,200億円の見込み/);
  assert.match(prompt, /## 1枚目\n- 来期の売上は1,200億円/);
  assert.match(fs.readFileSync(seen + ".args", "utf8"), /-p --model sonnet --tools/);
  const text = fs.readFileSync(out, "utf8");
  assert.match(text, /見直し役：sonnet/);
  assert.match(text, /\| 1 \| 来期の売上は1,200億円 \|/);
  assert.match(text, /## 扱い/);
});

test("--prompt-only は頼みの文だけを書き、--finish は外で得た答えを同じ指摘の表にする（claude を呼ばない）", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "見直し外-"));
  const md = path.join(dir, "in.md"), deck = path.join(dir, "deck.pptx"), out = path.join(dir, "指摘.md");
  const ask = path.join(dir, "頼み.txt"), ans = path.join(dir, "答え.txt");
  fs.writeFileSync(md, "# 売上\n来期の売上は1,200億円の見込み。\n");
  const pres = new pptxgen();
  pres.addSlide().addText("来期の売上は1,200億円", { x: 0.5, y: 0.5, w: 8, h: 0.5 });
  await pres.writeFile({ fileName: deck });
  const tool = path.join(__dirname, "..", "見直し役に見せる.js");
  // claude があっても呼ばれないよう、呼べば失敗する入口にしておく
  const env = { ...process.env, CLAUDE_BIN: "/bin/false", SLIDE_REVIEW_CMD: "" };
  execFileSync("node", [tool, "--prompt-only", md, deck, ask], { env });
  const prompt = fs.readFileSync(ask, "utf8");
  assert.match(prompt, /# 元ネタ[\s\S]*1,200億円の見込み/);
  assert.match(prompt, /## 1枚目\n- 来期の売上は1,200億円/);
  fs.writeFileSync(ans, "| 枚目 | スライドの文 | 元ネタの文 | 種類 | 直し方 |\n|---|---|---|---|---|\n| 1 | 来期の売上は1,200億円 | 見込み | 言い過ぎ | 見込みを残す |\n");
  const log = execFileSync("node", [tool, "--finish", md, deck, ans, out, "sonnet-5.5"], { env, encoding: "utf8" });
  assert.match(log, /（1件）/);
  const text = fs.readFileSync(out, "utf8");
  assert.match(text, /見直し役：sonnet-5.5/);
  assert.match(text, /## 扱い/);
});

test("見直し役が枚目の列を「5枚目」と書いても、指摘の数に入れる（扱いの関門が素通りしない）", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "見直し枚目-"));
  const out = path.join(dir, "指摘.md");
  const { writeReview } = require("../見直し役に見せる.js");
  const n = writeReview(out, "in.md", "deck.pptx", "m", "| 枚目 | スライドの文 | 元ネタの文 | 種類 | 直し方 |\n|---|---|---|---|---|\n| 5枚目 | a | b | 言い過ぎ | c |\n| 6 | a | b | 元ネタに無いこと | c |\n");
  assert.strictEqual(n, 2);
});

test("SLIDE_REVIEW_CMD があれば claude でなくその命令に頼みの文を渡す（ほかのエージェントを見直し役に）", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "見直し命令-"));
  const md = path.join(dir, "in.md"), deck = path.join(dir, "deck.pptx"), out = path.join(dir, "指摘.md"), seen = path.join(dir, "seen.txt");
  fs.writeFileSync(md, "# 売上\n来期の売上は1,200億円の見込み。\n");
  const pres = new pptxgen();
  pres.addSlide().addText("来期の売上は1,200億円", { x: 0.5, y: 0.5, w: 8, h: 0.5 });
  await pres.writeFile({ fileName: deck });
  const cmd = `cat > "${seen}"; echo "食い違いなし"`;
  const log = execFileSync("node", [path.join(__dirname, "..", "見直し役に見せる.js"), md, deck, out], { env: { ...process.env, CLAUDE_BIN: "/bin/false", SLIDE_REVIEW_CMD: cmd }, encoding: "utf8" });
  assert.match(log, /（0件）/);
  assert.match(fs.readFileSync(seen, "utf8"), /## 1枚目\n- 来期の売上は1,200億円/);
  assert.match(fs.readFileSync(out, "utf8"), /見直し役：cat > /);
});
