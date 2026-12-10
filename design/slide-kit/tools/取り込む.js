#!/usr/bin/env node
// このリポのスキルを、ほかのプロジェクトのフォルダに取り込む。型（このリポ）はそのまま1か所に置き、
// プロジェクトには型の場所を書き込んだスキルの写しだけを置く（.claude/skills/ と .agents/skills/ の両方）。
// 実行：node tools/取り込む.js <プロジェクトのフォルダ> [--maintain] [--force]
//   --maintain：型を直すスキル（slide-kit-maintain）も入れる（既定は資料を作る md-to-slides だけ）
//   --force   ：同じ名前のスキルがもうあっても上書きする（既定は止まる）
// 型を別の場所へ動かした時や、型のスキルを直した時は、もう一度流す（写しは手で直さない）
const fs = require("fs");
const path = require("path");

const KIT = path.resolve(__dirname, "..");
const DIRS = [".claude/skills", ".agents/skills"];

// 型の場所を書き込んだスキルの文を返す
function localize(name, text, kit = KIT) {
  const note = `> このスキルは型（\`${kit}\`）から取り込んだ写し。直す時は型のスキルを直し、型の直下で \`node tools/取り込む.js <このプロジェクト>\` を流し直す。\n\n`;
  let t = text;
  if (name === "md-to-slides") {
    t = t.replace(/このスキルの3つ上のフォルダ（このリポの直下、以下「型」）/, `型のフォルダ\`${kit}\`（以下「型」）`)
      .replace(/const TYPE = "<型のフォルダ>";[^\n]*/, `const TYPE = ${JSON.stringify(kit)};  // 型の場所`);
  } else if (name === "slide-kit-maintain") {
    t = t.replace(/パスはすべてこのリポの直下から見たもの。このスキルの3つ上のフォルダが直下。/,
      `型は\`${kit}\`。パスはすべて型の直下から見たもの。コマンドは型の直下に移って（cd）流す。直した型を使うプロジェクトでは、取り込み直す。`);
  }
  // 見出しの前（前書きの後）に断り書きを入れる
  return t.replace(/^(---\n[\s\S]*?\n---\n\n)/, `$1${note}`);
}

function install(project, { maintain = false, force = false, kit = KIT } = {}) {
  const proj = path.resolve(project);
  if (!fs.existsSync(proj) || !fs.statSync(proj).isDirectory()) throw new Error(`プロジェクトのフォルダが無い：${proj}`);
  if (proj === kit) throw new Error("型のリポ自体には取り込まない（スキルはもうある）");
  const names = ["md-to-slides"].concat(maintain ? ["slide-kit-maintain"] : []);
  const done = [];
  for (const dir of DIRS) for (const name of names) {
    const dst = path.join(proj, dir, name);
    if (fs.existsSync(dst) && !force) throw new Error(`もうある：${dst}（上書きするなら --force）`);
  }
  for (const dir of DIRS) for (const name of names) {
    const src = path.join(kit, ".claude/skills", name);
    const dst = path.join(proj, dir, name);
    fs.rmSync(dst, { recursive: true, force: true });
    fs.cpSync(src, dst, { recursive: true });
    const f = path.join(dst, "SKILL.md");
    fs.writeFileSync(f, localize(name, fs.readFileSync(f, "utf8"), kit));
    done.push(path.relative(proj, f));
  }
  return done;
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const proj = args.find((a) => !a.startsWith("--"));
  if (!proj) { console.error("使い方：node tools/取り込む.js <プロジェクトのフォルダ> [--maintain] [--force]"); process.exit(1); }
  try {
    const done = install(proj, { maintain: args.includes("--maintain"), force: args.includes("--force") });
    done.forEach((f) => console.log("置いた：" + f));
    if (!fs.existsSync(path.join(KIT, "node_modules"))) console.log(`参考：型に node_modules が無い。型の直下（${KIT}）で npm ci を流す`);
    console.log(`型の場所：${KIT}（動かしたら取り込み直す）`);
  } catch (e) { console.error("誤り：" + e.message); process.exit(1); }
}
module.exports = { install, localize };
