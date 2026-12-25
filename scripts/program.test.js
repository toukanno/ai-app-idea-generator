const { test } = require("node:test");
const assert = require("node:assert/strict");
const { validate, novel, example } = require("./program");
const { run } = require("../docs/program");
const { chromium } = require("playwright");
const { render } = require("./tools");
const data = require("./custom.fixture.json");
const words = {
  kind: "custom",
  title: "原稿の重複行を整理",
  help: "原稿の行を整理し、指定した語を含む行をまとめて抽出します。",
  labels: ["本文", "検索語"],
  controls: ["area", "text"],
  bounds: [null, null],
  samples: ["旅の記録\n旅の記録\n地図", "旅"],
  alternate: ["旅の記録\n旅の記録\n地図", "地図"],
  outputs: [
    ["重複を除いた行数", ["len", ["unique", ["lines", "$0"]]], "行"],
    [
      "一致する行",
      [
        "join",
        ["unique", ["filter", ["lines", "$0"], ["contains", "$item", "$1"]]],
        "、",
      ],
      "",
    ],
    [
      "重複行数",
      ["sub", ["len", ["lines", "$0"]], ["len", ["unique", ["lines", "$0"]]]],
      "行",
    ],
  ],
  test: [1, "旅の記録", "地図"],
};
test("new tools use their own logic and reject invalid results, clones and arbitrary code", () => {
  for (const x of [data, words, example]) assert.deepEqual(validate(x), x);
  assert.throws(() => novel({ ...example, title: "使い回し" }, "tools"));
  assert.throws(() => validate({ ...data, test: [0, "4件", "1件"] }));
  assert.throws(() =>
    validate({ ...data, controls: ["script", "number", "text"] }),
  );
  assert.throws(() =>
    validate({
      ...data,
      outputs: [...data.outputs, ["外部通信", ["fetch", "$0"], ""]],
    }),
  );
  assert.throws(() => run(data, ["-1", "1", "ログ"]));
  assert.match(run(words, words.samples).text, /重複行数　1行/);
});
test("independent custom tools load two scenarios and accept live edits on mobile", async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    for (const spec of [data, words, example]) {
      const p = await b.newPage({ viewport: { width: 320, height: 720 } });
      p.setDefaultTimeout(5000);
      await p.setContent(
        render(spec, (s) =>
          s.replaceAll("&", "&amp;").replaceAll('"', "&quot;"),
        ).split("<script")[0],
      );
      await p.addStyleTag({ path: "docs/style.css" });
      await p.addScriptTag({ path: "docs/program.js" });
      await p.addScriptTag({ path: "docs/tool.js" });
      await p.click("[data-demo]");
      assert.equal(await p.textContent("pre"), run(spec, spec.samples).text);
      await p.click("[data-compare]");
      assert.equal(await p.textContent("pre"), run(spec, spec.alternate).text);
      await p.locator("[data-field]").first().fill("");
      assert.ok(await p.isDisabled("[data-copy-result]"));
      await p.close();
    }
  } finally {
    await b.close();
  }
});
