const fs = require("fs"),
  path = require("path"),
  i = require("./icons.json");
const { publishable, titleOf } = require("./quality");
const { readTool, render } = require("./tools");
const root = path.join(__dirname, ".."),
  docs = path.join(root, "docs"),
  ideas = path.join(root, "ideas");
const base = "https://toukanno.github.io/ai-app-idea-generator/";
const esc = (s) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const categories = {
  sleep: ["ヘルスケア", /睡眠|健康|習慣|運動|感情|ストレス|メンタル/],
  nature: ["自然・旅行", /探索|自然|旅行|観光/],
  study: ["学習", /学習|記憶|勉強|復習/],
  food: ["フード", /料理|食材|献立|レシピ/],
  work: ["ビジネス", /企業|仕事|スキル|会議/],
  idea: ["暮らし", /.*/],
};
const plan = require("./plans");
const allocation = require("../queue/assignments.json");
const topics = new Map(require("../queue/issues.json").map((x) => [x.id, x]));
function page(body, e) {
  const u = e ? "../" : "./",
    url = base + (e ? "ideas/" + e.id + ".html" : ""),
    title = e
      ? e.title + " | AI App Ideas"
      : "AI App Ideas | すぐに使える無料ツールとアプリ企画集",
    desc =
      e?.desc ||
      "登録不要のミニツールをブラウザで試せます。AIが提案するアプリの企画を探して、試作プランや開発用プロンプトも保存できます。";
  return `<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
<meta name="description" content="${desc}"><meta property="og:title" content="${title}"><meta property="og:description" content="${desc}"><meta property="og:url" content="${url}"><meta property="og:type" content="${e ? "article" : "website"}"><meta property="og:site_name" content="AI App Ideas"><link rel="canonical" href="${url}"><link rel="icon" href="${u}art/logo.svg?v=lab1"><link rel="stylesheet" href="${u}style.css?v=program1"><script defer src="${u}app.js?v=studio1"></script><link rel="alternate" type="application/rss+xml" title="AI App Ideas" href="${u}feed.xml"></head>
<body class="${e ? "reader" : "home"}"><header><div class="wrap bar"><a class="brand" href="${u}index.html"><img width="36" height="36" alt="" src="${u}art/logo.svg?v=lab1">AI App Ideas</a><nav><a href="${u}index.html#lab">ツール</a><a href="${u}index.html#ideas">アイデア一覧</a></nav>
<form action="${u}index.html" role="search">${i.Search}<input type="search" aria-label="ツール・アイデアを検索" placeholder="ツール・アイデアを検索" name="q" autocomplete="off"><kbd>/</kbd></form>
<a class="saved" href="${u}index.html?saved=1">${i.Bookmark} 保存済み<small id="badge" hidden></small></a><button id="theme" aria-label="配色を切り替え">${i.Moon}${i.Sun}</button></div></header>
<main class="wrap">${body}</main><footer class="wrap"><span>AIによる企画案です。実在するサービスとは限りません。</span><a href="${u}feed.xml">${i.Rss} RSS</a><a href="https://github.com/toukanno/ai-app-idea-generator">GitHub ${i.ArrowUpRight}</a></footer><div role="status" id="toast"></div></body></html>`;
}
function save(e) {
  return `<button class="save" data-id="${e.id}" aria-label="保存" aria-pressed="false">${i.Bookmark}</button>`;
}
function art(e, card = false) {
  const variants = { "2026-03-15": "dish", "2026-03-12": "tomato" };
  const icon =
    variants[e.id] ||
    (/感情|ストレス|メンタル/.test(e.title + e.desc) ? "heart" : null) ||
    (card && e.type === "sleep" ? "clock" : e.type);
  return `<img class="art" alt="" src="art/${icon}.svg">`;
}
function date(e) {
  return `<time datetime="${e.id}">${e.id.replaceAll("-", ".")}</time>`;
}
function article(md) {
  let html = "",
    list = false;
  for (let line of md.split("\n")) {
    line = esc(line.trim()).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
    if (!line || line.startsWith("# ")) continue;
    if (/^[-*] /.test(line)) {
      if (!list) html += "<ul>";
      list = true;
      html += "<li>" + line.slice(2) + "</li>";
      continue;
    }
    if (list) html += "</ul>";
    list = false;
    html += line.startsWith("##")
      ? "<h2>" + line.replace(/^#+ */, "") + "</h2>"
      : "<p>" + line + "</p>";
  }
  return html + (list ? "</ul>" : "");
}
fs.mkdirSync(path.join(docs, "ideas"), { recursive: true });
let entries = [];
for (const f of fs
  .readdirSync(ideas)
  .filter((f) => /^\d{4}-\d\d-\d\d\.md$/.test(f))
  .sort()
  .reverse()) {
  const id = f.slice(0, 10),
    md = fs.readFileSync(path.join(ideas, f), "utf8"),
    file = path.join(docs, "ideas", id + ".html");
  if (!publishable(md)) {
    console.warn("掲載対象外", id);
    fs.writeFileSync(
      file,
      '<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="robots" content="noindex"><title>掲載終了</title><p>この記事は掲載を終了しました。</p><a href="../index.html">アイデア一覧に戻る</a></html>',
    );
    continue;
  }
  const raw = md.match(/^# (.+)/m)[1],
    title = esc(titleOf(md));
  const summary = md.match(/^#{2,3} 概要\s+(.+)/m)[1].replaceAll("**", "");
  const type = Object.keys(categories).find((k) =>
    categories[k][1].test(raw + summary),
  );
  const preview = readTool(id);
  const desc = esc(
    (id <= "2026-12-26" && require("./readers")[preview.kind]?.[0]) || summary,
  );
  const e = {
    id,
    title,
    type,
    desc,
    cat: topics.get(allocation[id])?.category || categories[type][0],
    href: "ideas/" + id + ".html",
  };
  const steps = plan(id, md, summary).map(esc);
  entries.push({ ...e, steps, md, file, tool: preview });
}
if (!entries.length) throw Error("No valid entries");
require("./discovery")(entries, base, docs);
const labels = ["想定ユーザー", "最初に作る機能", "最初の検証"];
for (const e of entries) {
  const related = entries
    .filter((x) => x.id !== e.id)
    .sort((a, b) => Number(b.type === e.type) - Number(a.type === e.type))
    .slice(0, 2);
  const content = e.md
    .split(/(?=^## )/m)
    .filter(
      (section) =>
        !/^## (想定ユーザー|最初に作る機能|最初の検証)\s*$/m.test(section),
    )
    .join("");
  const guide = e.id <= "2026-12-26" ? require("./readers")[e.tool.kind] : null;
  const copy = guide
    ? article(
        [
          "## " + guide[0],
          guide[1],
          "## 記入例を試す",
          guide[2],
          "## 結果の読み方",
          guide[3],
        ].join("\n"),
      )
    : article(content);
  const anchor = e.tool.kind === "memo" ? "memo" : "tool";
  const comparison =
    e.tool.kind === "custom"
      ? "<h2>記入例を比べる</h2><p>" +
        esc(
          require("./program").describe(e.tool).split("\n").slice(3).join("\n"),
        ).replaceAll("\n", "<br>") +
        "</p>"
      : "";
  const panel = `<aside><h2>${i.Sparkles} 試作プラン</h2><dl>${e.steps.map((v, n) => `<dt><span>0${n + 1}</span>${labels[n]}</dt><dd>${v}</dd>`).join("")}</dl>
 <button id="brief">${i.Copy} 開発プロンプトをコピー</button>
 <button id="download">${i.Download} 企画書を保存 (.md)</button></aside>`;
  fs.writeFileSync(
    e.file,
    page(
      `<div class="detail"><div class="cover"><a class="back" href="../index.html#ideas">${i.ArrowLeft} 一覧に戻る</a>
 <section class="feature ${e.type}"><div><div class="meta"><span>${e.cat}</span>${date(e)}</div><h1>${e.title}</h1><p>${e.desc}</p>
 <div class="actions"><a href="#${anchor}">ツールを使う ${i.ArrowRight}</a><a href="#guide">記事を読む</a>${save(e)}<button id="copy">${i.Link2} リンクをコピー</button></div></div>${art(e).replace('src="art', 'src="../art')}</section></div>
 ${render(e.tool, esc)}<script defer src="../studio.js"></script><div class="columns" id="guide"><article data-id="${e.id}">${comparison}${copy}${guide ? '<details class="proposal"><summary>AIアプリの企画原文を読む</summary>' + article(content) + "</details>" : ""}</article>${panel}</div>
 <section class="more"><h2>関連する企画とツール</h2><div>${related.map((x) => `<a class="${x.type}" href="${x.id}.html">${art(x).replace('src="art', 'src="../art')}<span>${x.title}</span>${i.ArrowRight}</a>`).join("")}</div></section></div>`,
      e,
    ),
  );
}
const cards = entries
  .map(
    (e) =>
      `<div class="card ${e.type}" data-id="${e.id}" data-cat="${e.cat}" data-text="${esc(e.tool?.title || "")} ${esc(e.md.replace(/\s+/g, " "))} ${e.steps.join(" ")}"><a href="${e.href}"><div class="banner">${art(e, true)}</div><div class="info"><div class="meta"><span>${e.cat}</span>${date(e)}</div><h3>${e.title}</h3>${e.tool ? "<strong>ツール付き</strong>" : ""}<p>${e.desc}</p></div></a>${save(e)}</div>`,
  )
  .join("");
const cats = [...new Set(entries.map((e) => e.cat))];
fs.writeFileSync(
  path.join(docs, "index.html"),
  page(`
${require("./home")(entries, esc)}
<section id="ideas"><div class="tools"><h2>アイデア一覧</h2><output></output><button id="random" aria-label="ランダムに読む">${i.Shuffle}<span>ランダム</span></button><button id="sort">${i.ArrowDownWideNarrow}<span>新着順</span></button><button id="view" aria-label="リスト表示に切り替え">${i.List}${i.LayoutGrid}</button></div>
<div class="filters">${["すべて", ...cats].map((c) => `<button>${c}</button>`).join("")}</div><div class="grid">${cards}</div>
<div id="empty" hidden><p></p><a href="index.html">すべてのアイデアを見る</a></div></section>`),
);
console.log(entries.length, "件を掲載");
