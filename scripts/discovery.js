const fs = require("node:fs");
const path = require("node:path");
module.exports = function discovery(entries, base, docs) {
  const write = (file, data) =>
    fs.writeFileSync(path.join(docs, file), data + "\n");
  const urls = [
    [base, entries[0].id],
    ...entries.map((e) => [base + e.href, e.id]),
  ];
  write(
    "sitemap.xml",
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
      urls
        .map(
          ([url, day]) =>
            "<url><loc>" + url + "</loc><lastmod>" + day + "</lastmod></url>",
        )
        .join("\n") +
      "\n</urlset>",
  );
  write(
    "feed.xml",
    `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>AI App Ideas</title><link>${base}</link><language>ja</language><description>AIが提案するアプリ企画と最初の検証方法</description>
<atom:link href="${base}feed.xml" rel="self" type="application/rss+xml"/>
${entries
  .slice(0, 30)
  .map(
    (e) =>
      `<item><title>${e.title}</title><description>${e.desc}</description><link>${base + e.href}</link><guid>${base + e.href}</guid><category>${e.cat}</category><pubDate>${new Date(e.id + "T00:00:00Z").toUTCString()}</pubDate></item>`,
  )
  .join("\n")}
</channel></rss>`,
  );
};
