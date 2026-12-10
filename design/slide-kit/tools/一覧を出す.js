#!/usr/bin/env node
// 選べるデザイン（デザイン/*.yaml）と色の組（色/*.yaml）の一覧を、JSON で出す。画面の選択肢を作るため。
// 実行：node tools/一覧を出す.js
// 出力：{"designs":[{"name","note","base","accent"}],"colors":[{"name","note","base","accent","accent_light"}]}
// note はファイルの1行目のコメント（「デザイン：」「色の組：」の後ろ）。並びは標準と紺と青を先に、ほかは名前の順
const fs = require("fs");
const path = require("path");
const yaml = require("js-yaml");

const HERE = path.join(__dirname, "..");
const FIRST = { デザイン: "標準", 色: "紺と青" };

function list(dir) {
  const files = fs.readdirSync(path.join(HERE, dir)).filter((f) => f.endsWith(".yaml"));
  return files.map((f) => {
    const text = fs.readFileSync(path.join(HERE, dir, f), "utf8");
    const head = (text.split("\n")[0] || "").replace(/^#\s*/, "");
    const name = f.replace(/\.yaml$/, "");
    const note = head
      .replace(/^(デザイン|色の組)(：|「[^」]*」：)/, "") // 頭の種類と名前
      .replace(new RegExp(`^${name}(。|（)`), (m, p) => (p === "（" ? "（" : ""))
      .replace(/。?(tools\/\S+ .*で作った|スライドの設定\.yaml と同じ)/g, "") // 作り方の覚え書きは画面に出さない
      .replace(/^（(.*)）$/, "$1").replace(/^（([^）]*)）/, "$1");
    const c = (yaml.load(text) || {}).colors || {};
    return { name, note, base: c.base, accent: c.accent, accent_light: c.accent_light };
  }).sort((a, b) => (b.name === FIRST[dir]) - (a.name === FIRST[dir]) || a.name.localeCompare(b.name, "ja"));
}

function options() {
  return { designs: list("デザイン"), colors: list("色") };
}

if (require.main === module) console.log(JSON.stringify(options()));
module.exports = { options };
