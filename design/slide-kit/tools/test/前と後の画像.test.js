const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs"), os = require("os"), path = require("path");
const sharp = require("sharp");
const { beforeAfter } = require("../前と後の画像.js");

test("大きさの違う2枚を、縮めずに左右に並べる", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "前と後-"));
  const a = path.join(dir, "a.png"), b = path.join(dir, "b.png"), out = path.join(dir, "out.png");
  await sharp({ create: { width: 200, height: 100, channels: 3, background: "#FF0000" } }).png().toFile(a);
  await sharp({ create: { width: 300, height: 150, channels: 3, background: "#0000FF" } }).png().toFile(b);
  await beforeAfter(out, a, b);
  const m = await sharp(out).metadata();
  assert.strictEqual(m.width, 200 + 24 + 300);
  assert.strictEqual(m.height, 56 + 150);
});
