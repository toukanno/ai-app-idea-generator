const { test } = require("node:test");
const assert = require("node:assert/strict");
const { publishable } = require("./quality");
const sample = `# 忘れ物メモ
## 概要
家を出る前に、その日の予定や天気に合わせて忘れそうな持ち物を通知します。
## 主な機能
- 天気の確認
- 予定の取り込み
- 持ち物の通知`;
test("accepts Japanese article with overview and features", () => {
  assert.equal(publishable(sample), true);
  assert.equal(publishable(sample.replaceAll("- ", "* ")), true);
});
test("rejects missing headings, incomplete outputs and corrupt text", () => {
  for (const text of [
    null,
    "",
    sample.slice(2),
    sample.replace("## 概要", ""),
    sample.replace("## 主な機能", ""),
    sample.split("- 持ち物")[0],
    sample + "<|begin_of_text|>",
    sample + " 맟",
    sample + " пищ",
  ]) {
    assert.equal(publishable(text), false);
  }
});
