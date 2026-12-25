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
const summaries = {
  24: "睡眠パターンをAIが分析し、あなたに合った就寝時間や寝室の環境を提案する睡眠サポートアプリ。",
  19: "写真や鳴き声から、出会った動植物の名前や生態を調べられる自然探索ガイド。",
  16: "手持ちの食材からレシピを探し、足りないものだけをリストにしてネットスーパーで注文。",
  15: "食材や好みでレシピを絞り込み、作った回数やお気に入りを記録できる料理アシスタント。",
  14: "日々の体験とふと思いついたメモを組み合わせて、新しいアイデアを提案。",
};
function page(body, e) {
  const u = e ? "../" : "./",
    url = base + (e ? "ideas/" + e.id + ".html" : ""),
    title = e
      ? e.title + " | AI App Ideas"
      : "AI App Ideas | AIが考えたアプリアイデア集",
    desc =
      e?.desc ||
      "AIが提案するアプリのアイデアを探して、気になる企画を保存できます。";
  return `<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
<meta name="description" content="${desc}"><meta property="og:title" content="${title}"><meta property="og:description" content="${desc}"><meta property="og:url" content="${url}"><meta property="og:type" content="${e ? "article" : "website"}"><meta property="og:site_name" content="AI App Ideas"><link rel="canonical" href="${url}"><link rel="icon" href="${u}art/logo.svg"><link rel="stylesheet" href="${u}style.css"><script defer src="${u}app.js"></script><link rel="alternate" type="application/rss+xml" title="AI App Ideas" href="${u}feed.xml"></head>
<body><header><div class="wrap bar"><a class="brand" href="${u}index.html"><img width="36" height="36" alt="" src="${u}art/logo.svg">AI App Ideas</a>
<form action="${u}index.html" role="search">${i.Search}<input type="search" aria-label="アイデアを検索" placeholder="アイデアを検索" name="q" autocomplete="off"><kbd>/</kbd></form>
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
  const desc = esc(
    (id.startsWith("2026-03-") && summaries[id.slice(-2)]) || summary,
  );
  const e = {
    id,
    title,
    type,
    desc,
    cat: categories[type][0],
    href: "ideas/" + id + ".html",
  };
  const steps = plan(id, md, summary).map(esc);
  entries.push({ ...e, steps, md, file, tool: readTool(e.id) });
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
  const panel = `<aside><h2>${i.Sparkles} 試作プラン</h2><dl>${e.steps.map((v, n) => `<dt><span>0${n + 1}</span>${labels[n]}</dt><dd>${v}</dd>`).join("")}</dl>
 <button id="brief">${i.Copy} 開発プロンプトをコピー</button>
 <button id="download">${i.Download} 企画書を保存 (.md)</button></aside>`;
  fs.writeFileSync(
    e.file,
    page(
      `<div class="detail"><a class="back" href="../index.html#ideas">${i.ArrowLeft} 一覧に戻る</a>
 <section class="feature ${e.type}"><div><div class="meta">${date(e)} · ${e.cat}</div><h1>${e.title}</h1><p>${e.desc}</p>
 <div class="actions">${save(e)}<button id="copy">${i.Link2} リンクをコピー</button></div></div>${art(e).replace('src="art', 'src="../art')}</section>
 ${render(e.tool, esc)}<div class="columns"><article data-id="${e.id}">${article(content)}</article>${panel}</div>
 <section class="more"><h2>あわせて読みたい</h2><div>${related.map((x) => `<a class="${x.type}" href="${x.id}.html">${art(x).replace('src="art', 'src="../art')}<span>${x.title}</span>${i.ArrowRight}</a>`).join("")}</div></section></div>`,
      e,
    ),
  );
}
const picks = ["2026-03-24", "2026-03-19", entries[0].id];
const slides = [...new Set([...picks, ...entries.map((e) => e.id)])]
  .map((id) => entries.find((e) => e.id === id))
  .filter(Boolean)
  .slice(0, 3);
const hero = slides
  .map(
    (e, n) =>
      `<section class="hero ${e.type}" ${n ? "hidden" : ""}><div class="intro"><div class="meta"><b>${i.Sparkles} PICK UP</b>${date(e)}</div><h1>${e.title}</h1><p>${e.desc}</p><div class="actions"><a href="${e.href}">詳しく見る ${i.ArrowRight}</a>${save(e)}</div></div>${art(e)}</section>`,
  )
  .join("");
const cards = entries
  .map(
    (e) =>
      `<div class="card ${e.type}" data-cat="${e.cat}" data-text="${esc(e.md.replace(/\s+/g, " "))} ${e.steps.join(" ")}"><a href="${e.href}"><div class="banner">${art(e, true)}</div><div class="info"><div class="meta"><span>${e.cat}</span>${date(e)}</div><h3>${e.title}</h3><p>${e.desc}</p></div></a>${save(e)}</div>`,
  )
  .join("");
const cats = [...new Set(entries.map((e) => e.cat))];
fs.writeFileSync(
  path.join(docs, "index.html"),
  page(`
<div class="slider" aria-live="polite">${hero}<div class="controls" ${slides.length < 2 ? "hidden" : ""}><button aria-label="前の特集">${i.ChevronLeft}</button><span>01 / 03</span><button aria-label="次の特集">${i.ChevronRight}</button></div></div>
<section id="ideas"><div class="tools"><h2>アイデア一覧</h2><output></output><button id="random" aria-label="ランダムに読む">${i.Shuffle}<span>ランダム</span></button><button id="sort">${i.ArrowDownWideNarrow}<span>新着順</span></button><button id="view" aria-label="リスト表示に切り替え">${i.List}${i.LayoutGrid}</button></div>
<div class="filters">${["すべて", ...cats].map((c) => `<button>${c}</button>`).join("")}</div><div class="grid">${cards}</div>
<div id="empty" hidden><p></p><a href="index.html">すべてのアイデアを見る</a></div></section>`),
);
console.log(entries.length, "件を掲載");
