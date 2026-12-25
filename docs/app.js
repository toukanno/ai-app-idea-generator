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
document.body.classList.toggle("dark", read("theme") === "dark");
$("#theme").onclick = () =>
  write("theme", document.body.classList.toggle("dark") ? "dark" : "light");
const search = $("input"),
  params = new URLSearchParams(location.search);
const saved = params.has("saved"),
  marked = (id) => read("idea-" + id) === "1";
function update() {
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
  if ($(".grid")) render();
}
addEventListener("storage", refresh);
addEventListener("pageshow", refresh);
update();
document.addEventListener("keydown", (ev) => {
  if (
    ev.key === "/" &&
    document.activeElement !== search &&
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
const slides = all(".hero"),
  cards = all(".card"),
  filters = all(".filters button");
let slide = 0,
  category = params.get("cat") || "すべて",
  old = params.has("old");
function move(by) {
  slide = (slide + by + slides.length) % slides.length;
  slides.forEach((e, n) => (e.hidden = n !== slide));
  $(".controls span").textContent = [slide + 1, slides.length]
    .map((n) => String(n).padStart(2, "0"))
    .join(" / ");
}
const normalize = (s) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96));
function render() {
  const q = search.value.trim(),
    words = normalize(q).split(/\s+/);
  $(".slider").hidden = !!q || saved;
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
      !words.every((w) => normalize(card.textContent).includes(w));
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
  all(".controls button").forEach(
    (b, n) => (b.onclick = () => move(n ? 1 : -1)),
  );
  sort();
  move(0);
  render();
}
