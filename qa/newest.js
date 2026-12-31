const { chromium } = require("playwright");
const { pathToFileURL } = require("node:url");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  for (const w of [390, 1440]) {
    const p = await b.newPage({ viewport: { width: w, height: 900 } });
    await p.goto(pathToFileURL(process.cwd() + "/docs/index.html").href);
    const s = (await p.screenshot({ type: "jpeg", quality: 60 })).toString("base64");
    const n = "new-" + w + ".jpg"; console.log("@@BEGIN " + n);
    for (let i = 0; i < s.length; i += 8000) console.log("@@" + s.slice(i, i + 8000));
    console.log("@@END " + n);
    console.log("NEWEST", await p.locator(".card h3").first().textContent(), await p.evaluate(() => document.documentElement.scrollWidth - innerWidth));
  }
  await b.close();
})();
