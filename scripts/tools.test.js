const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright");
const { compute } = require("../docs/tool");
const { validate, render, readTool, parse } = require("./tools");
const verify = require("./verify_tool");
test("examples have meaningful results and bad specifications fail closed", () => {
  assert.equal(
    compute("difference", ["米、卵、米", "米"]).text,
    "残り 1件\n・卵",
  );
  assert.match(compute("timeline", ["23:59", "復習,2"]).text, /\+1日 00:01/);
  assert.equal(
    compute("split", ["10", "甲,1\n乙,2"]).text,
    "合計 10\n甲：3\n乙：7",
  );
  assert.match(compute("priority", ["甲,2,2\n乙,3,1"]).text, /^1\. 乙/);
  assert.match(
    compute("checklist", ["甲、乙"], new Set(["甲"])).text,
    /1 \/ 2 完了\n残り：乙/,
  );
  assert.throws(() => compute("priority", ["危険,5,0"]));
  const spec = readTool("2026-03-16");
  for (const change of [
    { kind: "code" },
    { title: "<script>" },
    { samples: ["米", "米"] },
    { labels: [] },
  ]) {
    assert.throws(() => validate({ ...spec, ...change }));
  }
  assert.throws(() =>
    parse(
      "## 最初に作る機能\n違う名前\n## ツール設定\n" + JSON.stringify(spec),
      spec.kind,
    ),
  );
});
test("mobile tools work from actual article links and all five interactive modes", async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage({ viewport: { width: 360, height: 760 } });
    const base =
      process.env.SITE_TEST_URL || pathToFileURL(process.cwd() + "/docs/").href;
    const ids = fs
      .readdirSync("tools")
      .filter((f) => f.endsWith(".json"))
      .sort()
      .slice(-3)
      .map((f) => f.slice(0, -5));
    for (const id of new Set(["2026-03-16", "2026-03-17", ...ids])) {
      await verify(p, id, base + "ideas/" + id + ".html#tool");
      assert.ok(
        await p.evaluate(() => document.body.scrollWidth <= innerWidth),
      );
    }
    for (const [kind, samples] of [
      ["priority", ["復習,3,1\n音読,2,2"]],
      ["split", ["60", "基礎,2\n応用,1"]],
      ["checklist", ["復習\n音読"]],
    ]) {
      const spec = validate({
        kind,
        samples,
        title: "学習計画",
        labels: samples.length === 1 ? ["項目"] : ["総時間", "項目"],
      });
      const page = await b.newPage();
      await page.setContent(
        render(spec, (s) => s.replaceAll('"', "&quot;")).split("<script")[0],
      );
      await page.addScriptTag({ path: "docs/tool.js" });
      await page.click("[data-demo]");
      assert.equal(await page.textContent("pre"), compute(kind, samples).text);
      if (kind === "checklist") {
        await page.locator("input").first().check();
        assert.match(await page.textContent("pre"), /1 \/ 2/);
      }
      await page.close();
    }
  } finally {
    await b.close();
  }
});
