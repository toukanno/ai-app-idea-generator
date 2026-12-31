const { chromium } = require("playwright");
const fs = require("node:fs");
const BASE = process.env.BASE;
const out = "qa/out";
fs.mkdirSync(out, { recursive: true });
const log = [];
const say = (...a) => { const s = a.join(" "); console.log(s); log.push(s); };
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, locale: "ja-JP", timezoneId: "Asia/Tokyo" });
  await ctx.addInitScript(() => Object.defineProperty(navigator, "clipboard", { value: { writeText: async (s) => (window.copied = s) } }));
  const p = await ctx.newPage();
  p.setDefaultTimeout(8000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(p.url() + " " + e.message));
  p.on("console", (m) => m.type() === "error" && errors.push(p.url() + " console " + m.text()));
  p.on("response", (r) => r.status() >= 400 && errors.push(r.status() + " " + r.url()));
  const step = async (name, f) => { try { await f(); } catch (e) { say("FAIL", name, e.message.split("\n")[0]); } };

  // pages
  await p.goto(BASE + "index.html", { waitUntil: "load" });
  const ideas = await p.locator(".card a").evaluateAll((x) => x.map((a) => a.href));
  const pages = [BASE, ...ideas];
  const links = new Map();
  for (const url of pages) {
    let bytes = 0, n = 0;
    const h = async (r) => { n++; try { bytes += (await r.body()).length; } catch {} };
    p.on("response", h);
    const t = Date.now();
    await p.goto(url, { waitUntil: "load" });
    const nav = await p.evaluate(() => { const e = performance.getEntriesByType("navigation")[0]; return { dcl: Math.round(e.domContentLoadedEventEnd), load: Math.round(e.loadEventEnd), wire: performance.getEntriesByType("resource").reduce((s, r) => s + r.transferSize, e.transferSize) }; });
    p.off("response", h);
    say("PAGE", url.replace(BASE, "/"), "req", n, "bytes", bytes, JSON.stringify(nav));
    for (const x of await p.evaluate(() => [...document.querySelectorAll("a[href],img[src],link[href],script[src]")].map((e) => e.href || e.src))) links.set(x, url);
    const ids = await p.evaluate(() => [...document.querySelectorAll('a[href*="#"]')].filter((a) => a.pathname === location.pathname && a.hash && !document.querySelector(a.hash)).map((a) => a.hash));
    if (ids.length) say("DEAD ANCHOR", url, ids);
    const a11y = await p.evaluate(() => ({
      nolabel: [...document.querySelectorAll("button,a,input,textarea,select")].filter((e) => !e.textContent.trim() && !e.getAttribute("aria-label") && !e.closest("label")).map((e) => e.outerHTML.slice(0, 90)),
      h: [...document.querySelectorAll("h1,h2,h3")].map((e) => e.tagName + ":" + e.textContent.trim().slice(0, 20)).join(" "),
    }));
    if (a11y.nolabel.length) say("NOLABEL", url, a11y.nolabel.join(" | "));
    if (url.includes("12-27") || url === BASE) say("HEADINGS", url, a11y.h);
  }
  for (const [x, from] of links) {
    try { const r = await ctx.request.get(x, { maxRedirects: 3 }); if (r.status() !== 200) say("LINK", r.status(), x, "from", from); } catch (e) { say("LINK ERR", x, e.message.split("\n")[0]); }
  }
  say("links checked", links.size);
  const r404 = await ctx.request.get(BASE + "no-such-page"); say("404 page", r404.status(), (await r404.text()).slice(0, 120).replace(/\s+/g, " "));
  const feed = await ctx.request.get(BASE + "feed.xml"); say("feed", feed.status(), feed.headers()["content-type"]);
  const old = await ctx.request.get(BASE + "ideas/2026-03-18.html"); say("withdrawn", old.status());

  // layout
  for (const w of [320, 375, 390, 430, 768, 1024, 1440]) {
    await p.setViewportSize({ width: w, height: 844 });
    for (const url of pages) {
      await p.goto(url);
      const d = await p.evaluate(() => {
        const W = document.documentElement.clientWidth, o = [];
        for (const e of document.querySelectorAll("body *")) { const r = e.getBoundingClientRect(); if (r.width && r.right > W + 1 && !e.closest(".cover,.mast") && getComputedStyle(e).position !== "fixed") o.push(e.tagName + "." + e.className); }
        const small = [...document.querySelectorAll("a,button")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.height && (r.height < 24 || r.width < 24); }).map((e) => (e.textContent.trim() || e.getAttribute("aria-label") || e.className).slice(0, 14) + Math.round(e.getBoundingClientRect().width) + "x" + Math.round(e.getBoundingClientRect().height));
        const tiny = [...new Set([...document.querySelectorAll("p,a,span,h3,time,small,strong")].filter((e) => e.offsetParent && e.textContent.trim() && parseFloat(getComputedStyle(e).fontSize) < 12).map((e) => e.tagName + "." + e.className + parseFloat(getComputedStyle(e).fontSize).toFixed(1)))];
        const cut = [...document.querySelectorAll("a,button,h1,h2,h3,label")].filter((e) => e.offsetParent && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== "inline").map((e) => e.textContent.trim().slice(0, 20));
        return { over: document.documentElement.scrollWidth - W, o: o.slice(0, 4), small, tiny, cut };
      });
      if (d.over > 0 || d.o.length || d.cut.length) say("OVER", w, url.replace(BASE, "/"), JSON.stringify(d));
      if (w === 375 && (url === BASE || url.includes("12-27"))) say("TOUCH", url.replace(BASE, "/"), "small", d.small.join(","), "tiny", d.tiny.join(","));
    }
  }
  // screenshots
  for (const [w, h, n] of [[390, 844, "phone"], [1440, 900, "pc"]]) {
    await p.setViewportSize({ width: w, height: h });
    for (const [url, name] of [[BASE, "top"], [BASE + "ideas/2026-12-27.html", "tool"], [BASE + "ideas/2026-03-24.html", "idea"]]) {
      await p.goto(url); await p.waitForTimeout(300);
      if (name === "tool") await p.click("[data-demo]");
      if (name === "tool") await p.evaluate(() => scrollTo(0, 0));
      await p.screenshot({ path: `${out}/${n}-${name}.png` });
      await p.screenshot({ path: `${out}/${n}-${name}-full.png`, fullPage: true });
    }
  }
  await p.goto(BASE); await p.click("#theme"); await p.screenshot({ path: `${out}/pc-top-dark-full.png`, fullPage: true });
  await p.goto(ideas[0]); await p.click("[data-demo]"); await p.screenshot({ path: `${out}/pc-tool-dark-full.png`, fullPage: true });
  await p.click("#theme");

  // tools
  const R = (id) => BASE + "ideas/" + id + ".html";
  const txt = () => p.locator("#tool pre,#memo pre").textContent();
  const f = (i) => p.locator("[data-field],#memo textarea").nth(i);
  const day = (n) => new Date(Date.now() - n * 864e5).toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });
  const T = {
    "2026-12-27": [["1920", "1080", "1080", "1080"], ["1080", "1920", "1920", "1080"], ["0", "1", "1", "1"], ["", "1", "1", "1"], ["1600", "900", "1920", "1080"], ["1000.5", "700", "300", "300"]],
    "2026-12-26": [["A", "B", "C"]],
    "2026-12-25": [["5", "未記録", "2", ""], ["未記録", "3", "未記録", "x"], ["未記録", "未記録", "未記録", "x"]],
    "2026-03-24": [["22:00 06:00\n01:30 06:00", ""], ["25:00 06:00", ""], ["２３：００　０７：００", ""], ["7:00 7:00", ""], [Array(8).fill("23:00 07:00").join("\n"), ""]],
    "2026-03-19": [["鳥", "公園", "黒い", ""], ["鳥", "", "黒い", ""]],
    "2026-03-17": [["23:50", "読書,20\n片付け,15"], ["09:00", "作業"], ["09:00", "数学、30\n英語，15"]],
    "2026-03-16": [["卵、牛乳、パン", "牛乳"], ["卵,卵,パン", ""], ["じゃがいも", "ジャガイモ"], ["卵", "卵"]],
    "2026-03-15": [["カレー", "4", "6", "鶏肉,250,g\n塩,0.5,小さじ", ""], ["カレー", "0", "6", "鶏肉,250,g", ""], ["カレー", "3", "1", "卵,1,個", ""], ["カレー", "2", "4", "鶏肉、２５０、ｇ", ""], ["カレー", "2", "3", "塩,少々", ""], ["カレー", "2", "4", "小麦粉,1/2,カップ", ""]],
    "2026-03-14": [["a", "b", "c", "d"], ["a", "b", "b", "d"]],
    "2026-03-13": [["typescript, React,Go", "AWS", "TypeScript、go"], ["React", "", "react.js"]],
    "2026-03-12": [["トマト、卵", "10分以内"], ["たまご、ごはん、たまねぎ", "15分以内"], ["玉子、玉葱、ご飯", "15分以内"], ["牛肉", "指定なし"]],
    "2026-03-11": [["朝", "読書", [5, 6]], ["朝", "読書", [3, 4, 5]], ["朝", "読書", []], ["", "読書", []]],
  };
  for (const [id, cases] of Object.entries(T)) {
    for (const vals of cases) await step(id, async () => {
      await p.goto(R(id));
      for (let i = 0; i < vals.length; i++) {
        if (Array.isArray(vals[i])) { for (const n of vals[i]) await p.locator("[data-day]").nth(n).click(); continue; }
        const tag = await f(i).evaluate((e) => e.tagName);
        if (tag === "SELECT") await f(i).selectOption(vals[i]); else await f(i).fill(vals[i]);
      }
      const off = await p.locator("[data-copy-result],[data-copy]").first().isDisabled();
      say("TOOL", id, JSON.stringify(vals), off ? "[ERR]" : "[OK]", JSON.stringify(await txt()), "metrics", JSON.stringify(await p.locator("[data-metrics]").allTextContents()));
    });
    await step(id + " save", async () => {
      await p.goto(R(id));
      const vals = cases[0];
      for (let i = 0; i < vals.length; i++) { if (Array.isArray(vals[i])) { for (const n of vals[i]) await p.locator("[data-day]").nth(n).click(); continue; }
        const tag = await f(i).evaluate((e) => e.tagName); if (tag === "SELECT") await f(i).selectOption(vals[i]); else await f(i).fill(vals[i]); }
      const before = await txt();
      await p.click("[data-copy-result],[data-copy]"); const cp = await p.evaluate(() => window.copied);
      await p.click("[data-keep]"); await p.reload();
      const after = await f(0).inputValue();
      await p.locator(".records > summary").click();
      await p.click("[data-list] button:first-child");
      say("SAVE", id, "copy", cp === before, "restore", (await txt()) === before, "typed kept after reload", JSON.stringify(after));
      p.once("dialog", (d) => d.accept());
      await p.click("[data-list] button:last-child");
      say("  deleted ->", await p.locator(".records span").textContent());
    });
  }
  // list features
  await step("list", async () => {
    await p.goto(BASE);
    await p.click("#expand"); say("tiles", await p.locator(".tile:visible").count());
    for (const t of await p.locator(".filters button").allTextContents()) { await p.locator(".filters button", { hasText: t }).first().click(); say("FILTER", t, await p.locator("output").textContent(), await p.locator(".card:visible").count(), new URL(p.url()).search); }
    await p.goto(BASE + "?cat=" + encodeURIComponent("フード")); say("cat link", await p.locator(".card:visible").count());
    await p.goto(BASE);
    for (const q of ["睡眠", "レシピ", "すいみん", "react", "REACT", "ねむり", "xyz", "料理 AI", "卵"]) { await p.fill("input", q); say("SEARCH", q, "ideas", await p.locator(".card:visible").count(), "tools", await p.locator(".tile:visible").count(), "empty", await p.isVisible("#empty")); }
    await p.goto(BASE); await p.click("#sort"); say("oldest first", await p.locator(".card h3").first().textContent()); await p.reload(); say("after reload", await p.locator(".card h3").first().textContent());
    await p.goto(BASE); await p.locator(".card .save").nth(2).click(); await p.locator(".card .save").nth(5).click(); say("badge", await p.locator("#badge").textContent());
    await p.click(".saved"); await p.waitForLoadState(); say("SAVED view", p.url(), await p.locator(".card:visible h3").allTextContents(), "heading", await p.locator(".tools h2").textContent());
    await p.screenshot({ path: `${out}/pc-saved.png` });
    await p.reload(); say("saved after reload", await p.locator(".card:visible").count());
    await p.goto(BASE); await p.click("#random"); await p.waitForLoadState(); say("random ->", p.url());
    await p.goto(BASE); await p.click("#view"); await p.reload(); say("list view kept", await p.locator(".compact").count()); await p.setViewportSize({ width: 390, height: 844 }); await p.screenshot({ path: `${out}/phone-list.png`, fullPage: true });
    await p.goto(BASE); await p.keyboard.press("/"); say("slash focus", await p.evaluate(() => document.activeElement.tagName));
  });
  await step("prompt", async () => { await p.goto(R("2026-03-24")); await p.click("#brief"); say("PROMPT", JSON.stringify((await p.evaluate(() => window.copied)).slice(0, 1500))); });
  await step("old data", async () => {
    await p.goto(BASE);
    await p.evaluate(() => { localStorage.setItem("studio-records-2026-03-24", JSON.stringify([{ values: ["23:00 06:00", "旧"], checked: [], text: "平均 7時間0分", date: "2026/12/26 1:00:00", id: "x" }])); localStorage.setItem("tsuzuki-memo-v1", JSON.stringify(["あ", "い", "う"])); localStorage.setItem("idea-2026-03-15", "1"); localStorage.setItem("theme", "dark"); });
    await p.goto(R("2026-03-24")); await p.locator(".records > summary").click(); await p.click("[data-list] button:first-child"); say("OLD record", JSON.stringify(await txt()), await p.locator("body.dark").count());
    await p.goto(R("2026-12-26")); say("OLD memo", JSON.stringify(await txt()));
    await p.goto(BASE + "?saved=1"); say("OLD saved", (await p.locator(".card:visible h3").allTextContents()).join());
  });
  // dark preference
  const d = await b.newContext({ colorScheme: "dark" }); const q = await d.newPage(); await q.goto(BASE); say("OS dark ->", await q.evaluate(() => getComputedStyle(document.body).backgroundColor));
  say("ERRORS", errors.length, [...new Set(errors)].join("\n"));
  fs.writeFileSync(out + "/log.txt", log.join("\n"));
  await b.close();
})().catch((e) => { console.error(e); fs.writeFileSync(out + "/log.txt", log.join("\n")); process.exitCode = 1; });
