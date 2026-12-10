#!/usr/bin/env node
// スキルの正本（.claude/skills/）を、ほかのエージェントが読む置き場（.agents/skills/）へ写す。
// Claude Code は .claude/skills/、Codex・Gemini CLI・Antigravity・Grok は .agents/skills/ を読む。
// リンクにしないのは、Windows で git のリンクが普通のファイルになってしまうため。
// 実行：node tools/スキルを揃える.js          写す（.agents/skills/ を正本と同じにする）
//       node tools/スキルを揃える.js --check  食い違いを出すだけ（あれば終わり方1）
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const FROM = ".claude/skills", TO = [".agents/skills"];

function files(dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  const walk = (d, rel) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const r = path.join(rel, e.name);
      if (e.isDirectory()) walk(path.join(d, e.name), r); else out.push(r);
    }
  };
  walk(dir, "");
  return out.sort();
}

// 食い違い（足りない・違う・余分）を返す
function diff(root = ROOT) {
  const src = path.join(root, FROM), res = [];
  const want = files(src);
  for (const to of TO) {
    const dst = path.join(root, to), have = files(dst);
    for (const f of want) {
      if (!have.includes(f)) res.push(`${to}/${f}：無い`);
      else if (!fs.readFileSync(path.join(src, f)).equals(fs.readFileSync(path.join(dst, f)))) res.push(`${to}/${f}：中身が違う`);
    }
    for (const f of have) if (!want.includes(f)) res.push(`${to}/${f}：正本に無い`);
  }
  return res;
}

function sync(root = ROOT) {
  const src = path.join(root, FROM);
  for (const to of TO) {
    const dst = path.join(root, to);
    fs.rmSync(dst, { recursive: true, force: true });
    fs.cpSync(src, dst, { recursive: true });
  }
}

if (require.main === module) {
  if (process.argv[2] === "--check") {
    const d = diff();
    d.forEach((x) => console.log("違い：" + x));
    console.log(d.length ? `違いが${d.length}件。node tools/スキルを揃える.js で写す` : "揃っている");
    process.exit(d.length ? 1 : 0);
  }
  sync();
  console.log(`${FROM} → ${TO.join("・")} に写した`);
}
module.exports = { diff, sync };
