#!/usr/bin/env node
// デザイン（デザイン/*.yaml）と色の組（色/*.yaml）のすべての組み合わせに色を当て、設定の検査を流す。
// デザインや色の組を足した・直した時に、ほかの組み合わせで誤りや読みにくさが出ていないかを一度に見るため。
// 実行：node tools/組み合わせの検査.js [--design 名前] [--color 名前]（どちらも省くと全部）
// 出力：組み合わせごとに1行（誤り・注意の数）と、誤り・注意の中身。誤りが1件でもあれば終わり方1
const fs = require("fs");
const path = require("path");
const yaml = require("js-yaml");
const { apply, forDesign } = require("./色を当てる.js");
const { check } = require("./設定の検査.js");

const HERE = path.join(__dirname, "..");
const names = (dir) => fs.readdirSync(path.join(HERE, dir)).filter((f) => f.endsWith(".yaml")).map((f) => f.replace(/\.yaml$/, "")).sort((a, b) => a.localeCompare(b, "ja"));

function iconExists(name) {
  const [set, nm] = String(name).split("/");
  try { return !!require(`react-icons/${set}`)[nm]; } catch { return false; }
}

// 1つの組み合わせの設定を作って検査する
function checkPair(design, color, root = HERE) {
  const text = fs.readFileSync(path.join(root, "デザイン", design + ".yaml"), "utf8");
  const pal = yaml.load(fs.readFileSync(path.join(root, "色", color + ".yaml"), "utf8"));
  const cfg = yaml.load(apply(text, forDesign(yaml.load(text).colors, pal.colors)));
  return check(cfg, { iconExists });
}

function main() {
  const args = process.argv.slice(2);
  const pick = (flag) => { const i = args.indexOf(flag); return i >= 0 ? args[i + 1] : null; };
  const d = pick("--design"), c = pick("--color");
  const designs = d ? [d] : names("デザイン"), colors = c ? [c] : names("色");
  let bad = 0;
  for (const de of designs) for (const co of colors) {
    let r;
    try { r = checkPair(de, co); } catch (e) { r = { errors: ["読めない：" + e.message], warnings: [] }; }
    console.log(`${de} × ${co}：誤り${r.errors.length}件・注意${r.warnings.length}件`);
    r.errors.forEach((x) => console.log("  誤り：" + x));
    r.warnings.forEach((x) => console.log("  注意：" + x));
    if (r.errors.length) bad++;
  }
  console.log(bad ? `誤りのある組み合わせ ${bad} 個` : `${designs.length * colors.length} 個の組み合わせに誤りなし`);
  process.exit(bad ? 1 : 0);
}

if (require.main === module) main();
module.exports = { checkPair, names };
