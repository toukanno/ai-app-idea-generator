const { chromium } = require("playwright");
const { pathToFileURL } = require("node:url");
const LIVE = "https://toukanno.github.io/ai-app-idea-generator/";
const NEW = pathToFileURL(process.cwd() + "/docs/").href;
const only = (process.env.SHOTS || "").split(",").filter(Boolean);
const emit = (name, buf) => {
  const s = buf.toString("base64");
  console.log("@@BEGIN " + name);
  for (let i = 0; i < s.length; i += 8000) console.log("@@" + s.slice(i, i + 8000));
  console.log("@@END " + name);
};
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  const plan = [];
  for (const [side, base] of [["before", LIVE], ["after", NEW]])
    for (const [dev, w, h] of [["phone", 390, 844], ["pc", 1440, 900]])
      for (const [name, path] of [["top", "index.html"], ["tool", "ideas/2026-12-27.html"], ["idea", "ideas/2026-03-24.html"]])
        plan.push({ side, base, dev, w, h, name, path, full: true });
  for (const [name, path, w, extra] of [["dark-top", "index.html", 1440, "dark"], ["dark-tool", "ideas/2026-12-25.html", 1440, "dark"], ["list", "index.html", 1440, "list"], ["memo", "ideas/2026-12-26.html", 390, ""], ["habit", "ideas/2026-03-11.html", 390, ""], ["timeline", "ideas/2026-03-17.html", 768, ""], ["meal", "ideas/2026-03-12.html", 1440, ""], ["buy", "ideas/2026-03-16.html", 1024, ""], ["p320", "index.html", 320, ""], ["notfound", "404.html", 390, ""], ["saved", "index.html?saved=1", 390, "seed"], ["recent", "index.html", 1440, "seed"], ["recentp", "index.html", 390, "seed"]])
    plan.push({ side: "after", base: NEW, dev: "x", w, h: 844, name, path, extra, full: true });
  await Promise.all([0, 1, 2, 3].map(async (k) => {
    for (const s of plan.filter((_, i) => i % 4 === k)) {
      const id = [s.side, s.dev, s.name].join("-");
      if (only.length && !only.some((o) => id.includes(o))) continue;
      const c = await b.newContext({ viewport: { width: s.w, height: s.h }, colorScheme: s.extra === "dark" ? "dark" : "light", locale: "ja-JP", timezoneId: "Asia/Tokyo" });
      const p = await c.newPage();
      p.on("pageerror", (e) => console.log("PAGEERROR", id, e.message));
      if (s.extra === "seed") await p.addInitScript(() => { localStorage.setItem("recent-tools", '["2026-03-16","2026-03-24","2026-03-15"]'); localStorage.setItem("idea-2026-03-15", "1"); });
      if (s.extra === "list") await p.addInitScript(() => localStorage.setItem("idea-view", "list"));
      if (s.name === "notfound") await p.route(LIVE + "**", (r) => r.fulfill({ path: "docs/" + new URL(r.request().url()).pathname.replace("/ai-app-idea-generator/", "") }));
      await p.goto(s.base + s.path);
      const demo = p.locator("[data-demo],[data-example]").first();
      if (await demo.count()) await demo.click();
      await p.addStyleTag({ content: "header{position:relative!important}.tool-result,aside{position:static!important}" });
      await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(250);
      const over = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (over > 0) console.log("OVERFLOW", id, over);
      emit(id + ".jpg", await p.screenshot({ type: "jpeg", quality: 62, fullPage: true }));
      await c.close();
    }
  }));
  { const p = await b.newPage({ viewport: { width: 1200, height: 630 } }); await p.goto(pathToFileURL(process.cwd() + "/qa/og.html").href); emit("og.png", await p.screenshot({ type: "png" })); }
  await b.close();
})();
