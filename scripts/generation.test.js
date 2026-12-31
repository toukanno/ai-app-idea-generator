const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
test("a thin draft is revised before saving and same-day generation is idempotent", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "ideas-test-"));
  try {
    const script = path.resolve("scripts/generate_idea.js");
    const response = fs.readFileSync("editions/P0001.json", "utf8");
    const spec = JSON.parse(response).tool;
    const essay = fs.readFileSync("editions/P0001.md", "utf8");
    // Fences, bold and deep headings are only decoration: they are taken off, not rejected.
    const decorated = essay
      .replace(/^## /m, "### ")
      .replace("更新欄の見切れチェッカー", "**更新欄の見切れチェッカー**")
      .replace(/\n## /, "\n```\n確認する順番\n```\n\n## ");
    const mock = `
  global.Date=class extends Date{static now(){return Date.parse("2026-12-27T03:00:00Z")}constructor(...args){super(...(args.length?args:["2026-12-27T03:00:00Z"]))}};
  const axios=require(${JSON.stringify(require.resolve("axios"))})
  const replies=${JSON.stringify(["設計しました。\n" + response, "# 短すぎる記事", decorated])}
  global.setTimeout=fn=>fn()
  axios.post=async(_,request)=>{
   if(replies.length===1&&!request.messages[0].content.includes("前稿は次の点が足りない"))process.exit(10)
   if(!replies.length)process.exit(11)
   return {data:{choices:[{message:{content:replies.shift()}}]}}
  }
  require(${JSON.stringify(script)})`;
    const generate = () =>
      spawnSync(process.execPath, ["-e", mock], {
        cwd: root,
        env: { OPENROUTER_API_KEY: "fixture", QUEUE_ID: "P0001" },
        encoding: "utf8",
        timeout: 30000,
      });
    const run = generate();
    assert.equal(run.status, 0, run.stderr);
    const files = fs.readdirSync(path.join(root, "ideas"));
    assert.equal(files.length, 1);
    const draft = fs.readFileSync(path.join(root, "note", files[0]), "utf8");
    assert.ok(draft.includes("掲載範囲"));
    assert.ok(draft.endsWith(files[0].replace(".md", ".html#tool") + "\n"));
    const saved = require("./tools").readTool(
      "2026-12-27",
      path.join(root, "tools"),
    );
    assert.deepEqual(saved, spec);
    const item = require("./note").prepare(
      "2026-12-27",
      draft,
      fs.readFileSync(path.join(root, "ideas", files[0]), "utf8"),
      saved,
    );
    assert.ok(
      item.html.includes(item.link + '">更新欄の見切れチェッカーを試す'),
    );
    const second = generate();
    assert.equal(second.status, 0);
    assert.match(second.stdout, /作成済み/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
test("a paid model or damaged text stops the run before anything is saved", () => {
  const run = spawnSync(process.execPath, ["scripts/generate_idea.js"], {
    env: { OPENROUTER_API_KEY: "x", MODEL: "openrouter/free,vendor/model" },
    encoding: "utf8",
  });
  assert.notEqual(run.status, 0);
  assert.match(run.stderr, /無料モデル以外は使えません: vendor\/model/);
  const { parse } = require("./tools");
  const { issues } = require("./editorial");
  const raw = fs.readFileSync("editions/P0001.json", "utf8");
  const essay = fs.readFileSync("editions/P0001.md", "utf8");
  const { idea } = parse(raw, "__no_history__");
  assert.deepEqual(issues(essay.trim(), idea), []);
  for (const bad of ["\uFFFD", "设定", "时间", "확인", "ã\u0081\u0082"]) {
    assert.throws(() => parse(raw.replace("更新欄に", bad), "__no_history__"));
    assert.ok(issues(essay + bad, idea).includes("damaged text"), bad);
  }
});
