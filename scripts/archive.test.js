const test = require("node:test");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { pathToFileURL } = require("node:url");
const { run, week } = require("../docs/archive");
const specs = Object.values(require("./archive"));
const sample = (k) => specs.find((s) => s.kind === k).samples.slice();
test("archive tools calculate specific results and reject malformed entries", () => {
  assert.match(run("sleepLog", ["23:50 00:30", ""]).text, /平均 0時間40分/);
  assert.throws(() => run("sleepLog", ["23:60 00:30", ""]));
  assert.match(
    run("meal", ["卵、玉ねぎ、ご飯", "10分以内"]).text,
    /揃う献立 0件/,
  );
  assert.match(
    run("meal", ["卵、玉ねぎ、ご飯", "15分以内"]).text,
    /玉ねぎチャーハン/,
  );
  assert.match(run("skills", sample("skills")).text, /必須で未一致　SQL/);
  assert.match(run("recipe", sample("recipe")).text, /450 g/);
  assert.throws(() => run("recipe", ["スープ", "0", "3", "玉ねぎ,2,個", ""]));
  assert.match(
    run("habit", ["朝", "読書", week().slice(-3).join(",")]).text,
    /連続記録　3日/,
  );
  assert.match(
    run("habit", ["朝", "読書", week().slice(3, 6).join(",")]).text,
    /昨日までの連続記録　3日/,
  );
  assert.match(
    run("meal", ["たまご、ごはん、たまねぎ", "15分以内"]).text,
    /揃う献立 1件/,
  );
  assert.match(
    run("recipe", ["煮物", "2", "4", "砂糖,1/2,大さじ\n塩,少々", ""]).text,
    /砂糖　1 大さじ\n塩　少々/,
  );
  assert.throws(() => run("recipe", ["煮物", "2", "4", "塩,3", ""]));
  assert.match(run("field", ["鳥", "庭", "黒い", ""]).text, /くちばし/);
  assert.match(
    run("mix", sample("mix")).text,
    /付箋に次の一手を残す → 再開前に写真で見返す/,
  );
  assert.match(run("mood", sample("mood")).text, /\+1/);
});
test("every archive tool works, saves, reloads, exports and deletes its own data", async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage({ viewport: { width: 320, height: 800 } });
    p.setDefaultTimeout(7000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    const base =
      process.env.SITE_TEST_URL || pathToFileURL(process.cwd() + "/docs/").href;
    await p.goto(base + "index.html");
    await p.click("#expand");
    const links = await p
      .locator(".tile:visible")
      .evaluateAll((els) => els.map((a) => a.href));
    assert.equal(links.length, await p.locator(".card").count());
    for (const url of links.filter(
      (u) => u.split("/").at(-1).slice(0, 10) <= "2026-12-26",
    )) {
      await p.goto(url);
      await p.click("[data-demo],[data-example]");
      const result = p.locator("#tool pre,#memo pre");
      const initial = await result.textContent();
      assert.ok(await p.isEnabled("[data-keep]"), url + " " + initial);
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        url,
      );
      if (url.includes("03-17")) {
        await p.fill(
          ".quick input:first-of-type[type=text],.quick input:not([type])",
          "答え合わせ",
        );
        await p.click(".quick button");
        assert.match(await result.textContent(), /20:05/);
      }
      if (url.includes("03-16")) {
        await p.locator("[data-checks] input").first().check();
        assert.match(await result.textContent(), /残り 1件/);
      }
      if (url.includes("03-11")) {
        await p.locator("[data-day]").last().click();
        assert.match(await result.textContent(), /5 \/ 7/);
      }
      const expected = await result.textContent();
      if (await p.locator("#tool").count()) {
        await p.reload();
        assert.equal(await result.textContent(), expected, "draft " + url);
      }
      const pending = p.waitForEvent("download");
      await p.click("[data-export]");
      const file = await pending;
      assert.equal(
        require("node:fs").readFileSync(await file.path(), "utf8"),
        expected,
      );
      await p.evaluate(() =>
        Object.defineProperty(navigator, "clipboard", {
          value: { writeText: async (s) => (window.copied = s) },
        }),
      );
      await p.click("[data-share]");
      const shared = await p.evaluate(() => window.copied);
      const other = await (await b.newContext()).newPage();
      await other.goto(shared);
      assert.equal(
        await other.locator("#tool pre,#memo pre").textContent(),
        expected,
        "shared " + url,
      );
      await other.goto(url.split("#")[0] + "#tool=broken");
      await other.reload();
      assert.match(
        await other.locator("#tool > small,#memo > small").textContent(),
        /読み取れません/,
      );
      await other.context().close();
      await p.click("[data-keep]");
      await p.reload();
      await p.locator(".records > summary").click();
      await p.fill(".records input", "ZZZ-no-match");
      assert.equal(await p.locator(".records span").textContent(), "0件");
      await p.fill(".records input", "");
      await p.click("[data-list] button:first-child");
      assert.equal(await result.textContent(), expected, url);
      p.once("dialog", (d) => d.accept());
      await p.click("[data-list] button:last-child");
      assert.equal(await p.locator(".records span").textContent(), "0件");
    }
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
});
