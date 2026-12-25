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
    const idea = fs.readFileSync("ideas/2026-12-26.md", "utf8");
    const essay = fs.readFileSync("note/2026-12-26.md", "utf8").split("---")[0];
    const spec = require("./custom.fixture.json");
    const response = JSON.stringify({
      name: "つづきメモ",
      summary:
        "個人開発を中断して再開するときに、通信と通知を比較し、次に確認するファイルがどこかを整理します。",
      features: [
        "通信の件数を比較する",
        "確認すべき処理を見つける",
        "作業のメモを作る",
      ],
      target: "個人開発者",
      price: "無料版で試す",
      experiment: "再開までの時間を比べる",
      tool: spec,
    });
    const mock = `
  global.Date=class extends Date{static now(){return Date.parse("2026-12-27T03:00:00Z")}constructor(...args){super(...(args.length?args:["2026-12-27T03:00:00Z"]))}};
  const axios=require(${JSON.stringify(require.resolve("axios"))})
  const replies=${JSON.stringify([response, "# 短すぎる記事", essay.replace("金曜の夜", "つづきメモで「2件」と「1件」を比較する金曜の夜")])}
  global.setTimeout=fn=>fn()
  axios.post=async(_,request)=>{
   if(replies.length===1&&!request.messages[0].content.includes("前稿の改善点"))process.exit(10)
   if(!replies.length)process.exit(11)
   return {data:{choices:[{message:{content:replies.shift()}}]}}
  }
  require(${JSON.stringify(script)})`;
    const generate = () =>
      spawnSync(process.execPath, ["-e", mock], {
        cwd: root,
        env: { OPENROUTER_API_KEY: "fixture" },
        encoding: "utf8",
        timeout: 30000,
      });
    const run = generate();
    assert.equal(run.status, 0, run.stderr);
    const files = fs.readdirSync(path.join(root, "ideas"));
    assert.equal(files.length, 1);
    const draft = fs.readFileSync(path.join(root, "note", files[0]), "utf8");
    assert.ok(draft.includes("いつものメモ帳"));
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
    assert.ok(item.html.includes(item.link + '">つづきメモを試す'));
    const second = generate();
    assert.equal(second.status, 0);
    assert.match(second.stdout, /作成済み/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
