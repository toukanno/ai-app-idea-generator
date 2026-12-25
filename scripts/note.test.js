const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { prepare, post } = require("./note");
const { chromium } = require("playwright");
const date = "2026-12-26";
const idea = fs.readFileSync("ideas/" + date + ".md", "utf8");
const md = fs.readFileSync("note/" + date + ".md", "utf8");
const item = prepare(date, md, idea);
test("rejects changed source link, markup and malformed drafts", () => {
  for (const input of [
    md.replace(date, "2026-12-24"),
    md.replace("金曜の夜", "<b>"),
    md.replace("金曜の夜", "https://example.com"),
    md.slice(30),
  ])
    assert.throws(() => prepare(date, input, idea));
});
test("simulated editor verifies free price, receipt before submission and published link", async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const p = await browser.newPage();
    p.setDefaultTimeout(4000);
    let reserved = false,
      submits = 0,
      paid = true,
      duplicate = false;
    const pages = {
      "/": () => '<a href="/notes">自分の記事</a>',
      "/notes": () =>
        "<main>公開記事 " +
        (duplicate ? item.title : "") +
        '</main><a href="https://editor.note.com/notes/n123/edit/">新規投稿</a>',
      "/notes/n123/edit/": () =>
        `<input aria-label="記事タイトル"><div role="textbox" contenteditable="true" onpaste="event.preventDefault(); this.innerHTML=event.clipboardData.getData('text/html')"></div><button onclick="location='/notes/n123/publish/'">公開に進む</button>`,
      "/notes/n123/publish/": () =>
        `<input type=radio aria-label="無料" ${paid ? "" : "checked"}><button onclick="location='/submitted'">投稿する</button>`,
      "/submitted": () => {
        submits++;
        assert.ok(reserved);
        return "<button>リンクをコピー</button>";
      },
      "/sasukele/n/n123": () => "<h1>" + item.title + "</h1>" + item.html,
    };
    await p.route("**/*", (route) => {
      const page = pages[new URL(route.request().url()).pathname];
      return page
        ? route.fulfill({
            contentType: "text/html; charset=utf-8",
            body: page(),
          })
        : route.abort();
    });
    const attempt = async () => {
      await p.goto("https://note.com/");
      return post(p, item, async (info) => {
        assert.equal(info.status, "pending");
        reserved = true;
        return "proof";
      });
    };
    await assert.rejects(attempt, /free publication settings/);
    paid = false;
    duplicate = true;
    await assert.rejects(attempt, /duplicate check/);
    duplicate = false;
    assert.equal(submits, 0);
    assert.equal((await attempt()).sha, "proof");
    assert.equal(submits, 1);
  } finally {
    await browser.close();
  }
});
test("article checks require substance, consistency, failure cases and an experiment", () => {
  const { issues } = require("./editorial");
  const body = md.split("---")[0].trim();
  assert.deepEqual(issues(body, idea), []);
  for (const [draft, reason] of [
    [body.slice(0, 300), "depth"],
    [body.replace("つづきメモ", "他のアプリ"), "headline"],
    [
      body.replace(/誤|間違|失敗|違い|取り消|修正|戻せ|削除/g, "〇"),
      "failure case",
    ],
    [
      body.replace(/手間|時間|負担|費用|コスト|面倒|遅く|複雑/g, ""),
      "trade-off",
    ],
    [body + "いかがでしたか", "boilerplate"],
    [body.replace("金曜の夜", "調査によると"), "unsafe content"],
  ])
    assert.ok(issues(draft, idea).includes(reason), reason);
  assert.ok(item.title.includes("保存バグ"));
  assert.ok(item.html.startsWith("<p>金曜の夜"));
});
test("sign-in errors classify new messages only", () => {
  const { authFailure } = require("./note");
  assert.equal(authFailure("", new Set()), "unconfirmed");
  assert.equal(
    authFailure("本人確認が必要です", new Set()),
    "interactive verification",
  );
  assert.equal(
    authFailure("パスワードをご確認ください", new Set()),
    "credentials rejected",
  );
  assert.equal(authFailure("", new Set([429])), "temporary restriction");
});
test("published page check uses the generated HTML and rejects a different day", () => {
  const { deployed } = require("./note");
  const html = fs.readFileSync("docs/ideas/" + date + ".html", "utf8");
  assert.ok(deployed(html, date));
  assert.ok(!deployed(html, "2026-12-25"));
  assert.ok(!deployed("<html>not found</html>", date));
});
