const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)];
let timer;
function show(message) {
  $("#toast").textContent = message;
  clearTimeout(timer);
  timer = setTimeout(() => ($("#toast").textContent = ""), 2200);
}
function read(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    show("ブラウザで保存できませんでした");
    return false;
  }
}
// The page sets .dark before first paint from the saved choice or the device setting.
$("#theme").onclick = () =>
  write("theme", document.body.classList.toggle("dark") ? "dark" : "light");
const search = $("input"),
  params = new URLSearchParams(location.search);
const saved = params.has("saved"),
  marked = (id) => read("idea-" + id) === "1";
function update() {
  const badge = $("#badge");
  try {
    const n = Object.keys(localStorage).filter(
      (k) => /^idea-\d{4}-\d{2}-\d{2}$/.test(k) && read(k) === "1",
    ).length;
    badge.hidden = !n;
    badge.textContent = n;
  } catch {}
  for (const b of all(".save")) {
    const on = marked(b.dataset.id);
    b.setAttribute("aria-pressed", on);
    b.setAttribute("aria-label", on ? "保存を解除" : "保存する");
  }
}
for (const b of all(".save"))
  b.onclick = () => {
    const id = b.dataset.id,
      on = marked(id);
    if (write("idea-" + id, on ? "0" : "1")) {
      show(on ? "保存を解除しました" : "このブラウザに保存しました");
      refresh();
    }
  };
function refresh() {
  update();
  if (cards.length) render();
}
addEventListener("storage", refresh);
addEventListener("pageshow", refresh);
update();
document.addEventListener("keydown", (ev) => {
  if (
    ev.key === "/" &&
    !ev.target.closest("input,textarea,[contenteditable]") &&
    !ev.metaKey &&
    !ev.ctrlKey
  ) {
    ev.preventDefault();
    search.focus();
  }
});
if ($("#copy"))
  $("#copy").onclick = async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      show("リンクをコピーしました");
    } catch {
      prompt("リンクをコピー", location.href);
    }
  };
for (const b of all("[data-bench]"))
  b.onclick = () => {
    for (const x of all("[data-bench]"))
      x.setAttribute("aria-pressed", x === b);
    for (const v of all(".bench [data-a]"))
      v.textContent = v.dataset[b.dataset.bench];
  };
const tiles = all(".tile"),
  shown = 6,
  cards = all(".card"),
  filters = all(".filters button");
let expanded = false,
  category = params.get("cat") || "すべて",
  old = params.has("old");
const normalize = (s) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96));
const index = new Map(
  cards.map((c) => [
    c,
    normalize(
      c.textContent +
        " " +
        c.dataset.text +
        " " +
        (tiles.find((t) => t.dataset.id === c.dataset.id)?.textContent || ""),
    ),
  ]),
);
function render() {
  const q = search.value.trim(),
    words = normalize(q).split(/\s+/);
  $(".mast").hidden = !!q || saved;
  recent();
  let matches = 0;
  for (const tile of tiles) {
    const text = normalize(tile.textContent + " " + tile.dataset.text);
    const hit = words.every((w) => text.includes(w));
    tile.hidden = !hit || (++matches > shown && !expanded && !q);
  }
  $("#lab").hidden = saved || !matches;
  $("#expand").hidden = matches <= shown || !!q;
  $("#expand").textContent = expanded
    ? "閉じる"
    : "すべて見る（" + matches + "）";
  $("#expand").setAttribute("aria-expanded", String(expanded));
  $(".tools h2").textContent = saved
    ? "保存済み"
    : q
      ? "検索結果"
      : "アイデア一覧";
  filters.forEach((b) =>
    b.setAttribute("aria-pressed", category === b.textContent),
  );
  let count = 0;
  for (const card of cards) {
    card.hidden =
      (saved && !marked(card.querySelector("button").dataset.id)) ||
      (category !== "すべて" && category !== card.dataset.cat) ||
      !words.every((w) => index.get(card).includes(w));
    if (!card.hidden) count++;
  }
  $("output").textContent = count + "件";
  $("#empty").hidden = count > 0;
  $("#empty p").textContent =
    saved && !q && category === "すべて"
      ? "記事のしおりを押すと、ここに保存されます。"
      : "条件に合うアイデアが見つかりませんでした。";
  $("#random").disabled = !count;
  $("#sort span").textContent = old ? "古い順" : "新着順";
  const url = new URL(location.href);
  for (const [key, value] of Object.entries({
    q,
    cat: category === "すべて" ? "" : category,
    old: old ? "1" : "",
  }))
    value ? url.searchParams.set(key, value) : url.searchParams.delete(key);
  if (url.href !== location.href)
    try {
      history.replaceState(null, "", url);
    } catch {}
}
if (cards.length) {
  function setList(list) {
    $(".grid").classList.toggle("compact", list);
    $("#view").setAttribute(
      "aria-label",
      list ? "カード表示に切り替え" : "リスト表示に切り替え",
    );
    $("#view").setAttribute("aria-pressed", list);
  }
  setList(read("idea-view") === "list");
  $("#view").onclick = () => {
    const list = !$(".grid").classList.contains("compact");
    setList(list);
    write("idea-view", list ? "list" : "grid");
  };
  if (!filters.some((b) => b.textContent === category)) category = "すべて";
  if (saved) {
    $(".saved").href = "index.html";
    $(".saved").classList.add("active");
  }
  search.value = params.get("q") || "";
  $("form").onsubmit = (e) => {
    e.preventDefault();
    search.blur();
    render();
  };
  search.oninput = render;
  filters.forEach(
    (b) =>
      (b.onclick = () => {
        category = b.textContent;
        render();
      }),
  );
  function sort() {
    for (const c of old ? [...cards].reverse() : cards) $(".grid").append(c);
  }
  $("#sort").onclick = () => {
    old = !old;
    sort();
    render();
  };
  $("#random").onclick = () => {
    const visible = cards.filter((c) => !c.hidden);
    visible[Math.floor(Math.random() * visible.length)]
      ?.querySelector("a")
      .click();
  };
  $("#expand").onclick = () => {
    expanded = !expanded;
    render();
  };
  sort();
  render();
  recent();
  addEventListener("pageshow", recent);
  $("#backup").hidden = !saved;
  $("#backup-save").onclick = exportData;
  $("#backup-move").onclick = moveData;
  $("#backup input").onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      if (file.size > 5e6) throw Error();
      show(importData(JSON.parse(await file.text())) + "件を追加しました");
      refresh();
    } catch {
      show("このファイルは読み込めませんでした");
    }
    e.target.value = "";
  };
}
function recent() {
  let ids = [];
  try {
    ids = JSON.parse(read("recent-tools")) || [];
  } catch {}
  const links = (Array.isArray(ids) ? ids : [])
    .map((id) => tiles.find((t) => t.dataset.id === id))
    .filter(Boolean)
    .map((tile) => {
      const a = document.createElement("a");
      a.href = tile.href;
      a.textContent = tile.querySelector("h3").textContent;
      return a;
    });
  $("#recent div").replaceChildren(...links);
  $("#recent").hidden = !links.length || saved || !!search.value.trim();
}
function exportData() {
  const data = {
    app: "ai-app-ideas",
    version: 1,
    saved: [],
    records: {},
    memo: null,
  };
  try {
    data.memo = JSON.parse(read("tsuzuki-memo-v1"));
  } catch {}
  for (const key of Object.keys(localStorage)) {
    const id = key.match(/^(?:idea|studio-records)-(\d{4}-\d\d-\d\d)$/)?.[1];
    if (!id) continue;
    if (key.startsWith("idea-")) {
      if (read(key) === "1") data.saved.push(id);
    } else
      try {
        data.records[id] = JSON.parse(read(key));
      } catch {}
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(data)], { type: "application/json" }),
  );
  a.download =
    "ai-app-ideas-" + new Date().toLocaleDateString("sv-SE") + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
// The site moved here from toukanno.github.io. Browsers keep data per address, so a
// page that is still there reads the old data and hands it over once, on request.
function moveData() {
  const from = "https://toukanno.github.io";
  const page = open(from + "/ai-app-ideas-move.html");
  if (!page) {
    show("別のタブを開けませんでした。ポップアップを許可してください");
    return;
  }
  addEventListener("message", function take(e) {
    if (e.origin !== from || e.source !== page) return;
    removeEventListener("message", take);
    try {
      const n = importData(e.data);
      show(n ? n + "件を引き継ぎました" : "引き継ぐデータはありませんでした");
      refresh();
    } catch {
      show("前のアドレスのデータを読み取れませんでした");
    }
  });
}
// Adds to what is here and never replaces it. Returns the number of new items.
function importData(data) {
  const day = /^\d{4}-\d\d-\d\d$/,
    text = (v) => typeof v === "string" && v.length <= 20000;
  if (data?.app !== "ai-app-ideas" || !Array.isArray(data.saved)) throw Error();
  let added = 0;
  for (const id of data.saved)
    if (day.test(id) && !marked(id) && write("idea-" + id, "1")) added++;
  for (const [id, items] of Object.entries(data.records || {})) {
    if (!day.test(id) || !Array.isArray(items)) continue;
    const key = "studio-records-" + id,
      here = JSON.parse(read(key) || "[]"),
      known = new Set(here.map((r) => r.id));
    const fresh = items
      .filter(
        (r) =>
          [r?.id, r?.text, r?.date].every(text) &&
          Array.isArray(r.values) &&
          r.values.every(text) &&
          !known.has(r.id),
      )
      .map(({ id, text, date, values, checked }) => ({
        id,
        text,
        date,
        values,
        checked: Array.isArray(checked)
          ? checked.filter((x) => typeof x === "string")
          : [],
      }));
    if (fresh.length && write(key, JSON.stringify([...here, ...fresh])))
      added += fresh.length;
  }
  const memo = "tsuzuki-memo-v1",
    { memo: draft } = data;
  let empty = true;
  try {
    empty = !JSON.parse(read(memo))?.some((v) => v.trim());
  } catch {}
  if (
    empty &&
    Array.isArray(draft) &&
    draft.length === 3 &&
    draft.every(text) &&
    draft.some((v) => v.trim()) &&
    write(memo, JSON.stringify(draft))
  )
    added++;
  return added;
}
if ($("article")) {
  const title = $("h1").textContent;
  const sections = all("article h2, article p, article li, article tr").map(
    (el) => {
      if (el.tagName === "TR")
        return [...el.cells].map((c) => c.textContent).join(" | ");
      const prefix = { H2: "## ", LI: "- ", P: "" }[el.tagName];
      return prefix + el.textContent;
    },
  );
  const plan = all("aside dd").map(
    (dd, n) =>
      "## " + all("aside dt")[n].lastChild.textContent + "\n" + dd.textContent,
  );
  const brief = [
    "# " + title,
    ...sections,
    ...plan,
    "出典 " + $("link[rel=canonical]").href,
  ].join("\n\n");
  $("#brief").onclick = async () => {
    const prompt =
      "以下の企画の「最初に作る機能」に絞って、日本語の試作品を設計してください。初めに仮説、必要な画面、操作手順、検証の合格条件を示し、架空のサンプルデータで動く最小構成を実装してください。外部送信や課金は行わず、未確定の条件を明記してください。\n\n" +
      brief;
    try {
      await navigator.clipboard.writeText(prompt);
      show("開発プロンプトをコピーしました");
    } catch {
      window.prompt("開発プロンプトをコピー", prompt);
    }
  };
  $("#download").onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([brief], { type: "text/markdown;charset=utf-8" }),
    );
    a.download = "idea-" + $("article").dataset.id + ".md";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  const from = new URL(document.referrer || location.href);
  if (
    from.origin === location.origin &&
    from.pathname.replace(/index\.html$/, "") ===
      new URL("../", location.href).pathname
  )
    $(".back").href = from.pathname + from.search + "#ideas";
}
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  const root = new URL("./", document.currentScript?.src || location.href);
  addEventListener("load", async () => {
    try {
      await navigator.serviceWorker.register(new URL("sw.js", root));
      await navigator.serviceWorker.ready;
      // The first visit loaded before the worker, so store this page now.
      const files = performance
        .getEntriesByType("resource")
        .map((r) => r.name)
        .filter((x) => x.startsWith(root.href) && !x.endsWith("sw.js"));
      const cache = await caches.open("pages-v1");
      await cache.addAll([
        location.origin + location.pathname,
        ...new Set(files),
      ]);
      document.documentElement.dataset.offline = "ready";
    } catch {}
  });
}
if (
  location.protocol === "http:" &&
  location.hostname === "ideas.toukanno.com"
) {
  // Move to https only when it answers, so the page never points at a dead address.
  const secure = location.href.replace("http:", "https:");
  fetch(new URL("/feed.xml", secure), { mode: "no-cors" }).then(
    () => location.replace(secure),
    () => {},
  );
}
