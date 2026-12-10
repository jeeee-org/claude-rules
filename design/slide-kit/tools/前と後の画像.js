// 直す前と後の一覧の画像を、左右に並べて1枚にする（大きさが違っても縮めずに並べ、上に「前」「後」の札を付ける）。
// 実行：NODE_PATH=<node_modules> node tools/前と後の画像.js 出力.png 前.png 後.png
const sharp = require("sharp");

async function beforeAfter(out, before, after) {
  const [a, b] = await Promise.all([sharp(before).metadata(), sharp(after).metadata()]);
  const gap = 24, label = 56;
  const width = a.width + gap + b.width, height = label + Math.max(a.height, b.height);
  const tag = (text, w) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${label}"><text x="12" y="${label - 14}" font-size="36" font-weight="bold" fill="#1B2A4A">${text}</text></svg>`);
  await sharp({ create: { width, height, channels: 3, background: "#FFFFFF" } })
    .composite([
      { input: tag("前", a.width), left: 0, top: 0 },
      { input: tag("後", b.width), left: a.width + gap, top: 0 },
      { input: before, left: 0, top: label },
      { input: after, left: a.width + gap, top: label },
    ]).png().toFile(out);
  return { width, height };
}

module.exports = { beforeAfter };
if (require.main === module) {
  const [out, before, after] = process.argv.slice(2);
  if (!out || !before || !after) { console.error("使い方：前と後の画像.js 出力.png 前.png 後.png"); process.exit(1); }
  beforeAfter(out, before, after).then(() => console.log("wrote", out));
}
