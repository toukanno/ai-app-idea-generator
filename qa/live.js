const { chromium } = require("playwright");
const fs = require("node:fs");
const BASE = fs.readFileSync("qa/base", "utf8").trim();
const OLD = "https://toukanno.github.io/ai-app-idea-generator/";
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  const c = await b.newContext({ timezoneId: "Asia/Tokyo" });
  const p = await c.newPage(); p.setDefaultTimeout(9000);
  const say = (...a) => console.log("LIVE", ...a);
  const step = async (n, f) => { try { await f(); } catch (e) { say("FAIL", n, e.message.split("\n")[0]); } };
  await step("404", async () => { const r = await p.goto(BASE + "ideas/none.html"); say("404", r.status(), await p.locator("h1").textContent(), await p.evaluate(() => getComputedStyle(document.querySelector(".jump a")).backgroundColor)); await p.click(".jump a"); await p.waitForLoadState(); say("404 link ->", p.url()); });
  await step("old links", async () => { for (const x of ["", "ideas/2026-03-16.html#tool", "ideas/2026-12-27.html", "feed.xml", "index.html?cat=%E5%AD%A6%E7%BF%92"]) { const r = await p.goto(OLD + x); const first = p.url(); await p.waitForURL(/^https:\/\/ideas/, { timeout: 6000 }).catch(() => {}); await p.waitForLoadState(); say("OLD", x || "/", r.status(), first, "->", p.url(), await p.locator("[data-demo]:visible").count(), await p.title().catch(() => "")); } });
  await step("offline", async () => {
    await p.goto(BASE + "ideas/2026-03-16.html"); await p.locator("html[data-offline=ready]").waitFor();
    await c.setOffline(true); await p.reload(); await p.click("[data-demo]"); say("offline tool", (await p.locator("#tool pre").textContent()).split("\n")[0]);
    await p.goto(BASE + "index.html"); say("offline top", await p.locator(".tile:visible").count()); await c.setOffline(false);
  });
  await step("meta", async () => { await p.goto(BASE + "ideas/2026-12-27.html"); say("meta", JSON.stringify(await p.evaluate(() => [...document.querySelectorAll("link[rel=canonical],meta[property='og:url'],meta[property='og:image'],link[rel=manifest]")].map((e) => e.content || e.href)))); for (const f of ["og.png", "manifest.webmanifest", "sw.js", "sitemap.xml", "feed.xml", "art/icon-192.png"]) { const r = await c.request.get(BASE + f); say("file", f, r.status(), r.headers()["content-type"]); } const s = await (await c.request.get(BASE + "sitemap.xml")).text(); say("sitemap", (s.match(/<loc>/g) || []).length, s.match(/<loc>(.*?)</)[1]); });
  await step("http", async () => { const r = await c.request.get(BASE.replace("https", "http"), { maxRedirects: 0 }); say("http", r.status(), r.headers().location || ""); });
  await step("move", async () => {
    const q = await c.newPage(); q.setDefaultTimeout(12000);
    await q.goto("https://toukanno.github.io/ai-app-ideas-move.html");
    await q.evaluate(() => { localStorage.setItem("idea-2026-03-15", "1"); localStorage.setItem("tsuzuki-memo-v1", '["あ","","う"]'); localStorage.setItem("studio-records-2026-03-24", JSON.stringify([{ values: ["23:00 06:00", ""], text: "平均", date: "x", id: "a" }])); });
    await q.goto(BASE + "index.html?saved=1"); await q.click("#backup-move");
    await q.locator("#toast", { hasText: "引き継ぎました" }).waitFor();
    say("move", await q.locator("#toast").textContent(), await q.locator(".card:visible").count(), JSON.stringify(await q.evaluate(() => Object.keys(localStorage))));
  });
  await b.close();
})();
