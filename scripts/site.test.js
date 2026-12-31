const { test } = require("node:test");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { pathToFileURL } = require("node:url");
const fs = require("node:fs");
const path = require("node:path");
const base =
  process.env.SITE_TEST_URL ||
  pathToFileURL(path.resolve("docs") + path.sep).href;
test("all entries have working assets, plans and navigation", async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage();
    const errors = [];
    p.on("pageerror", (err) => errors.push(err.message));
    p.setDefaultTimeout(8000);
    await p.goto(base + "index.html");
    const articles = await p
      .locator(".card a")
      .evaluateAll((links) => links.map((a) => a.href));
    assert.ok(articles.length > 0);
    assert.equal(articles.length, new Set(articles).size);
    const feed = fs.readFileSync("docs/feed.xml", "utf8");
    const sitemap = fs.readFileSync("docs/sitemap.xml", "utf8");
    assert.equal(feed.match(/<item>/g).length, Math.min(articles.length, 30));
    assert.equal(sitemap.match(/<loc>/g).length, articles.length + 1);
    const sampled = new Set([...articles.slice(0, 10), ...articles.slice(-11)]);
    for (const url of articles) {
      assert.ok(sitemap.includes("/ideas/" + url.split("/").pop()));
      if (!sampled.has(url)) {
        const html = fs.readFileSync(
          "docs/ideas/" + url.split("/").pop(),
          "utf8",
        );
        assert.ok(
          html.includes("data-settings=") && html.includes("<article data-id="),
        );
        continue;
      }
      await p.goto(url);
      assert.equal(await p.locator("aside dd").count(), 3);
      assert.ok(
        await p.evaluate(() =>
          [...document.images].every((i) => i.naturalWidth > 0),
        ),
      );
      for (const href of await p
        .locator(".more a")
        .evaluateAll((els) => els.map((a) => a.href)))
        assert.ok(articles.includes(href) && href !== url);
    }
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
});
test("mobile search, reading list, plan export, copy and display preferences", async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage();
    p.setDefaultTimeout(6000);
    await p.addInitScript(() =>
      Object.defineProperty(navigator, "clipboard", {
        value: { writeText: async (s) => (window.copied = s) },
      }),
    );
    await p.goto(base + "index.html");
    const fits = () =>
      p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
    for (const width of [1440, 768, 390, 320]) {
      await p.setViewportSize({ width, height: 800 });
      assert.ok(await fits());
    }
    await p.click("#view");
    await p.fill("input", "DreamWeaver 週間分");
    assert.equal(await p.locator(".card:visible").count(), 1);
    await p.click(".card:visible .save");
    await p.click(".saved");
    await p.waitForSelector(".compact .card:visible");
    await p.click(".card.sleep:visible a");
    assert.ok(await fits());
    assert.ok(
      await p
        .locator("#copy")
        .evaluate((el) => el.scrollWidth <= el.clientWidth),
    );
    await p.click("#brief");
    assert.match(
      await p.evaluate(() => window.copied),
      /最初に作る機能[\s\S]+DreamWeaver[\s\S]+7日間/,
    );
    const downloading = p.waitForEvent("download");
    await p.click("#download");
    const download = await downloading;
    assert.match(
      fs.readFileSync(await download.path(), "utf8"),
      /## 最初の検証/,
    );
    await p.click("#theme");
    await p.click(".saved");
    assert.ok(await p.locator("body.dark").count());
    await p.click(".card:visible .save");
    await p.waitForSelector("#empty");
  } finally {
    await b.close();
  }
});
test("memo preview, clipboard, local persistence and removal", async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage();
    await p.addInitScript(() =>
      Object.defineProperty(navigator, "clipboard", {
        value: { writeText: async (s) => (window.copied = s) },
      }),
    );
    await p.setViewportSize({ width: 360, height: 780 });
    p.setDefaultTimeout(6500);
    await p.goto(base + "ideas/2026-12-26.html");
    await p.locator("#memo textarea").first().fill("通信は1回");
    await p.reload();
    assert.equal(
      await p.locator("#memo textarea").first().inputValue(),
      "通信は1回",
    );
    await p.click("[data-example]");
    await p.click("[data-copy]");
    assert.match(await p.evaluate(() => window.copied), /console.trace/);
    await p.click("[data-undo]");
    assert.equal(
      await p.locator("#memo textarea").first().inputValue(),
      "通信は1回",
    );
    p.once("dialog", (d) => d.accept());
    await p.click("[data-clear]");
    await p.reload();
    assert.equal(await p.locator("#memo textarea").first().inputValue(), "");
    assert.ok(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
  } finally {
    await b.close();
  }
});
test("tool library, combined search and direct links on narrow screens", async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage();
    p.setDefaultTimeout(7000);
    await p.goto(base + "index.html");
    for (const width of [320, 390, 725, 1024, 1360]) {
      await p.setViewportSize({ width, height: 780 });
      assert.ok(
        await p.evaluate(() =>
          [
            ...document.querySelectorAll(".jump a,.bar,.tile:not([hidden])"),
          ].every(
            (e) =>
              e.scrollWidth <= e.clientWidth + 1 &&
              e.scrollHeight <= e.clientHeight + 1,
          ),
        ),
      );
    }
    const key = p.locator(".bench .readout strong");
    const before = await key.textContent();
    await p.click('[data-bench="b"]');
    assert.notEqual(await key.textContent(), before);
    await p.click('[data-bench="a"]');
    assert.equal(await key.textContent(), before);
    await p.click('.jump a[href="#lab"]');
    assert.match(p.url(), /#lab$/);
    assert.equal(await p.locator(".tile:visible").count(), 6);
    if (await p.isVisible("#expand")) {
      await p.click("#expand");
      assert.ok((await p.locator(".tile:visible").count()) > 6);
    }
    await p.fill("input", "卵");
    assert.ok(await p.isVisible('.tile[data-id="2026-03-12"]'));
    await p.fill("input", "復習スケジュール");
    assert.ok(await p.isHidden(".mast"));
    assert.ok(await p.isVisible('.card[data-id="2026-03-17"]'));
    await p.click('.tile[data-id="2026-03-17"]');
    await p.waitForSelector('#tool[data-ready="yes"]');
    assert.match(p.url(), /2026-03-17.html#tool$/);
  } finally {
    await b.close();
  }
});
test("theme follows the device until a choice is saved, and notice pages work", async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage({ colorScheme: "dark" });
    p.setDefaultTimeout(6000);
    await p.goto(base + "index.html");
    assert.equal(await p.locator("body.dark").count(), 1);
    await p.click("#theme");
    await p.reload();
    assert.equal(await p.locator("body.dark").count(), 0);
    for (const file of ["404.html", "ideas/2026-03-18.html"]) {
      const html = fs.readFileSync("docs/" + file, "utf8");
      assert.match(html, /noindex/);
      assert.match(html, /index\.html#ideas/);
    }
  } finally {
    await b.close();
  }
});
test("recent tools and a merged backup move saved work to another browser", async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage();
    p.setDefaultTimeout(6000);
    await p.goto(base + "ideas/2026-03-24.html");
    await p.locator("[data-field]").first().fill("23:00 06:00");
    await p.click("[data-keep]");
    await p.goto(base + "index.html");
    assert.equal(await p.locator("#recent a").count(), 1);
    await p.locator(".card .save").nth(1).click();
    await p.goto(base + "index.html?saved=1");
    const wait = p.waitForEvent("download");
    await p.click("#backup-save");
    const file = await (await wait).path();
    const q = await (await b.newContext()).newPage();
    await q.goto(base + "index.html?saved=1");
    for (const message of ["2件を追加しました", "0件を追加しました"]) {
      await q.setInputFiles("#backup input", {
        name: "backup.json",
        mimeType: "application/json",
        buffer: fs.readFileSync(file),
      });
      await q.locator("#toast", { hasText: message }).waitFor();
    }
    assert.equal(await q.locator(".card:visible").count(), 1);
    await q.setInputFiles("#backup input", {
      name: "x.json",
      mimeType: "application/json",
      buffer: Buffer.from('{"saved":1}'),
    });
    await q.locator("#toast", { hasText: "読み込めません" }).waitFor();
    await q.goto(base + "ideas/2026-03-24.html");
    await q.locator(".records > summary").click();
    assert.match(await q.locator("[data-list]").textContent(), /7時間0分/);
  } finally {
    await b.close();
  }
});
test("an opened tool still works without a connection", async () => {
  const types = {
    ".html": "text/html",
    ".js": "text/javascript",
    ".css": "text/css",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".webmanifest": "application/manifest+json",
  };
  const server = require("node:http")
    .createServer((req, res) => {
      const file = path.join("docs", new URL(req.url, "http://x").pathname);
      if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
        res.writeHead(404).end();
        return;
      }
      res.writeHead(200, { "content-type": types[path.extname(file)] || "" });
      res.end(fs.readFileSync(file));
    })
    .listen(0);
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const site = "http://localhost:" + server.address().port + "/";
    const c = await b.newContext();
    const p = await c.newPage();
    p.setDefaultTimeout(8000);
    await p.goto(site + "ideas/2026-03-16.html");
    await p.locator("html[data-offline=ready]").waitFor();
    await c.setOffline(true);
    server.close();
    server.closeAllConnections();
    await p.reload();
    await p.click("[data-demo]");
    assert.match(await p.locator("#tool pre").textContent(), /残り 2件/);
    await p.goto(site + "index.html?saved=1");
    assert.equal(await p.locator(".tools h2").textContent(), "保存済み");
  } finally {
    server.close();
    await b.close();
  }
});
test("data saved at the old address moves to the new one on request", async () => {
  const site = require("./base");
  assert.equal(
    fs.readFileSync("docs/CNAME", "utf8").trim(),
    new URL(site).hostname,
  );
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const c = await b.newContext({ serviceWorkers: "block" });
    const old = "https://toukanno.github.io/ai-app-ideas-move.html";
    await c.route("https://toukanno.github.io/**", (r) =>
      r.fulfill({ path: "scripts/move.html", contentType: "text/html" }),
    );
    await c.route(site + "**", (r) =>
      r.fulfill({ path: "docs" + new URL(r.request().url()).pathname }),
    );
    const p = await c.newPage();
    p.setDefaultTimeout(8000);
    await p.goto(old);
    await p.evaluate(() => {
      localStorage.setItem("idea-2026-03-15", "1");
      localStorage.setItem("idea-2026-03-16", "0");
      localStorage.setItem("other-app", "keep out");
      localStorage.setItem("tsuzuki-memo-v1", '["あ","","う"]');
      localStorage.setItem(
        "studio-records-2026-03-24",
        JSON.stringify([
          {
            values: ["23:00 06:00", ""],
            text: "平均 7時間0分",
            date: "x",
            id: "a",
          },
        ]),
      );
    });
    await p.goto(site + "index.html?saved=1");
    await p.click("#backup-move");
    await p.locator("#toast", { hasText: "3件を引き継ぎました" }).waitFor();
    assert.equal(await p.locator(".card:visible").count(), 1);
    assert.deepEqual(await p.evaluate(() => Object.keys(localStorage).sort()), [
      "idea-2026-03-15",
      "studio-records-2026-03-24",
      "tsuzuki-memo-v1",
    ]);
    await p.click("#backup-move");
    await p
      .locator("#toast", { hasText: "引き継ぐデータはありません" })
      .waitFor();
  } finally {
    await b.close();
  }
});
