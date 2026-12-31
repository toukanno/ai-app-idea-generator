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
<<<<<<< HEAD
=======
// Checked by hand on 2026-12-31. A new idea shows nothing here until someone has looked.
const similar = require("./similar.json");
>>>>>>> claude/modern-redesign
const asset = require("./asset");
const allocation = require("../queue/assignments.json");
const topics = new Map(require("../queue/issues.json").map((x) => [x.id, x]));
const themeScript =
  '<script>try{var t=localStorage.getItem("theme");if(t?t==="dark":matchMedia("(prefers-color-scheme: dark)").matches)document.body.classList.add("dark")}catch(e){}</script>';
function page(body, e, special) {
  const u = special ? base : e ? "../" : "./",
    url = base + (e ? "ideas/" + e.id + ".html" : ""),
    title = special
      ? special + " | AI App Ideas"
      : e
        ? e.title + " | AI App Ideas"
        : "AI App Ideas | すぐに使える無料ツールとアプリ企画集",
    desc =
      e?.desc ||
      "登録不要のミニツールをブラウザで試せます。AIが提案するアプリの企画を探して、試作プランや開発用プロンプトも保存できます。";
  const meta = special
    ? '<meta name="robots" content="noindex">'
    : `<meta name="description" content="${desc}"><meta property="og:title" content="${title}"><meta property="og:description" content="${desc}"><meta property="og:url" content="${url}"><meta property="og:type" content="${e ? "article" : "website"}"><meta property="og:site_name" content="AI App Ideas"><meta property="og:image" content="${base}og.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image"><link rel="canonical" href="${url}">`;
  return `<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
<<<<<<< HEAD
${meta}<link rel="icon" href="${u}${asset("art/logo.svg")}"><link rel="stylesheet" href="${u}${asset("style.css")}"><script defer src="${u}${asset("app.js")}"></script><link rel="alternate" type="application/rss+xml" title="AI App Ideas" href="${u}feed.xml"></head>
=======
${meta}<link rel="icon" href="${u}${asset("art/logo.svg")}"><link rel="apple-touch-icon" href="${u}art/icon-180.png"><link rel="manifest" href="${u}manifest.webmanifest"><meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)"><meta name="theme-color" content="#101318" media="(prefers-color-scheme: dark)"><link rel="stylesheet" href="${u}${asset("style.css")}"><script defer src="${u}${asset("app.js")}"></script><link rel="alternate" type="application/rss+xml" title="AI App Ideas" href="${u}feed.xml"></head>
>>>>>>> claude/modern-redesign
<body class="${special ? "notice" : e ? "reader" : "home"}">${themeScript}<header><div class="wrap bar"><a class="brand" href="${u}index.html"><img width="30" height="30" alt="" src="${u}${asset("art/logo.svg")}">AI App Ideas</a><nav><a href="${u}index.html#lab">ツール</a><a href="${u}index.html#ideas">アイデア一覧</a></nav>
<form action="${u}index.html" role="search">${i.Search}<input type="search" aria-label="ツール・アイデアを検索" placeholder="ツール・アイデアを検索" name="q" autocomplete="off"><kbd>/</kbd></form>
<a class="saved" href="${u}index.html?saved=1">${i.Bookmark}<span>保存済み</span><small id="badge" hidden></small></a><button id="theme" aria-label="配色を切り替え">${i.Moon}${i.Sun}</button></div></header>
<main class="wrap">${body}</main><footer class="wrap"><span>AIによる企画案です。実在するサービスとは限りません。</span><a href="${u}feed.xml">${i.Rss} RSS</a><a href="https://github.com/toukanno/ai-app-idea-generator">GitHub ${i.ArrowUpRight}</a></footer><div role="status" id="toast"></div></body></html>`;
}
const notice = (title, text) =>
  page(
    `<h1>${title}</h1><p>${text}</p><div class="jump"><a href="${base}index.html#lab">ツールを使う ${i.ArrowRight}</a><a href="${base}index.html#ideas">アイデア一覧を見る</a></div>`,
    null,
    title,
  );
function save(e) {
  return `<button class="save" data-id="${e.id}" aria-label="保存" aria-pressed="false">${i.Bookmark}</button>`;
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
<<<<<<< HEAD
=======
function rival(id) {
  if (!similar[id]) return "";
  const [name, url, text] = similar[id].map(esc);
  return `<h2>似た既存サービス</h2><p><a href="${url}" rel="noopener">${name}</a>　${text}</p><p>似た機能はすでに使えます。誰のどの場面で違いを出すかを決めてから作り始めてください。（2026年12月31日に調べた内容です）</p>`;
}
>>>>>>> claude/modern-redesign
function comparisonTable(spec) {
  const { labels, samples, alternate } = spec;
  const { run } = require("../docs/program");
  const cells = (name, a, b) =>
    `<tr${a === b ? "" : ' class="changed"'}><th scope="row">${esc(name)}</th><td>${esc(a)}</td><td>${esc(b)}</td></tr>`;
  const [first, second] = [samples, alternate].map((v) => run(spec, v).rows);
  return `<h2>記入例を比べる</h2><table><thead><tr><td></td><th scope="col">例1</th><th scope="col">例2</th></tr></thead><tbody>${labels.map((x, n) => cells(x, samples[n], alternate[n])).join("")}</tbody><tbody>${first.map((r, n) => cells(r[0], String(r[1]), String(second[n][1]))).join("")}</tbody></table>`;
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
      notice(
        "掲載を終了しました",
        "この記事は公開を取りやめました。ほかのアイデアはそのまま読めます。",
      ),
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
    .slice(0, 3);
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
  const comparison = e.tool.kind === "custom" ? comparisonTable(e.tool) : "";
  const panel = `<aside><h2>${i.Sparkles} 試作プラン</h2><dl>${e.steps.map((v, n) => `<dt><span>0${n + 1}</span>${labels[n]}</dt><dd>${v}</dd>`).join("")}</dl>
 <button id="brief">${i.Copy} 開発プロンプトをコピー</button>
 <button id="download">${i.Download} 企画書を保存 (.md)</button></aside>`;
  fs.writeFileSync(
    e.file,
    page(
      `<div class="detail"><div class="cover"><a class="back" href="../index.html#ideas">${i.ArrowLeft} 一覧に戻る</a>
 <section class="feature ${e.type}"><div class="meta"><span>${e.cat}</span>${date(e)}</div><h1>${e.title}</h1><p>${e.desc}</p>
 <div class="actions"><a href="#${anchor}">ツールを使う ${i.ArrowRight}</a><a href="#guide">記事を読む</a>${save(e)}<button id="copy">${i.Link2} リンクをコピー</button></div></section></div>
<<<<<<< HEAD
 ${render(e.tool, esc)}<script defer src="../${asset("studio.js")}"></script><div class="columns" id="guide"><article data-id="${e.id}">${comparison}${copy}${guide ? '<details class="proposal"><summary>AIアプリの企画原文を読む</summary>' + article(content) + "</details>" : ""}</article>${panel}</div>
=======
 ${render(e.tool, esc)}<script defer src="../${asset("studio.js")}"></script><div class="columns" id="guide"><article data-id="${e.id}">${comparison}${copy}${guide ? '<details class="proposal"><summary>AIアプリの企画原文を読む</summary>' + article(content) + "</details>" : ""}${rival(e.id)}</article>${panel}</div>
>>>>>>> claude/modern-redesign
 <section class="more"><h2>関連する企画とツール</h2><div>${related.map((x) => `<a class="${x.type}" href="${x.id}.html"><span>${x.title}</span><small>${esc(x.tool.title)}</small>${i.ArrowRight}</a>`).join("")}</div></section></div>`,
      e,
    ),
  );
}
const keywords = (tool) =>
  esc(
    [tool.title, tool.help, ...(tool.labels || []), ...(tool.samples || [])]
      .filter(Boolean)
      .join(" ")
      .replace(/\s+/g, " "),
  );
const cards = entries
  .map(
    (e) =>
      `<div class="card ${e.type}" data-id="${e.id}" data-cat="${e.cat}" data-text="${keywords(e.tool)} ${esc(e.md.replace(/\s+/g, " "))} ${e.steps.join(" ")}"><a href="${e.href}"><div class="meta"><span>${e.cat}</span>${date(e)}</div><h3>${e.title}</h3><p>${e.desc}</p><strong><small>ツール</small>${esc(e.tool.title)}</strong></a>${save(e)}</div>`,
  )
  .join("");
const cats = [...new Set(entries.map((e) => e.cat))];
fs.writeFileSync(
  path.join(docs, "index.html"),
  page(`
${require("./home")(entries, esc)}
<section id="ideas"><div class="tools"><h2>アイデア一覧</h2><output></output><button id="random" aria-label="ランダムに読む">${i.Shuffle}<span>ランダム</span></button><button id="sort">${i.ArrowDownWideNarrow}<span>新着順</span></button><button id="view" aria-label="リスト表示に切り替え">${i.List}${i.LayoutGrid}</button></div>
<div class="filters">${["すべて", ...cats].map((c) => `<button>${c}</button>`).join("")}</div><div class="grid">${cards}</div>
<div id="empty" hidden><p></p><a href="index.html">すべてのアイデアを見る</a></div>
<div id="backup" hidden><h2>このブラウザのデータ</h2><p>保存したアイデアとツールの履歴を1つのファイルにまとめます。別の端末で読み込むと、そこにある分に追加されます。</p><div class="jump"><button id="backup-save">ファイルに書き出す</button><label>ファイルを読み込む<input type="file" accept="application/json,.json"></label></div></div></section>`),
);
fs.writeFileSync(
  path.join(docs, "404.html"),
  notice(
    "ページが見つかりません",
    "アドレスが変わったか、入力に間違いがあるようです。",
  ),
);
fs.writeFileSync(
  path.join(docs, "404.html"),
  notice(
    "ページが見つかりません",
    "アドレスが変わったか、入力に間違いがあるようです。",
  ),
);
console.log(entries.length, "件を掲載");
