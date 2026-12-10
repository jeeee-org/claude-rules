const test = require("node:test");
const assert = require("node:assert");
const { options } = require("../一覧を出す.js");

test("デザインと色の組を、標準と紺と青を先頭に、説明と色つきで並べる", () => {
  const o = options();
  assert.strictEqual(o.designs[0].name, "標準");
  assert.strictEqual(o.colors[0].name, "紺と青");
  assert.ok(o.designs.length >= 8 && o.colors.length >= 9);
  for (const x of [...o.designs, ...o.colors]) {
    assert.match(x.base, /^[0-9A-Fa-f]{6}$/);
    assert.ok(x.note.length > 0, x.name);
    assert.ok(!/^(デザイン|色の組)/.test(x.note), x.note);
  }
});
