// ページの画像（PNG）を並べて1枚の一覧にする。
// 実行：NODE_PATH=<node_modules> node tools/一覧の画像.js 出力.png 列の数 画像1.png 画像2.png ...
const sharp = require("sharp");

(async () => {
  const [out, colsArg, ...files] = process.argv.slice(2);
  if (!out || !files.length) { console.error("使い方：一覧の画像.js 出力.png 列の数 画像..."); process.exit(1); }
  const cols = Number(colsArg) || 4;
  const meta = await sharp(files[0]).metadata();
  const w = meta.width, h = meta.height, gap = 8;
  const rows = Math.ceil(files.length / cols);
  const composite = await Promise.all(files.map(async (f, i) => ({
    input: await sharp(f).resize(w, h).toBuffer(),
    left: (i % cols) * (w + gap), top: Math.floor(i / cols) * (h + gap),
  })));
  await sharp({ create: { width: cols * (w + gap) - gap, height: rows * (h + gap) - gap, channels: 3, background: "#9AA4AE" } })
    .composite(composite).png().toFile(out);
  console.log("wrote", out);
})();
