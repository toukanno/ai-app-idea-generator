(() => {
  const root = document.querySelector("#memo,#tool");
  if (!root?.capture) return;
  const $ = (s) => root.querySelector(s),
    key = "studio-records-" + document.querySelector("article").dataset.id;
  const text = () => $("pre").textContent;
  const actions = document.createElement("div");
  actions.className = "studio-actions";
  actions.innerHTML =
    "<button data-keep>履歴に保存</button><button data-export>テキスト保存</button><button data-share>入力つきリンクをコピー</button>";
  $(".tool-result").append(actions);
  const panel = document.createElement("details");
  panel.className = "records";
  panel.innerHTML =
    '<summary>このブラウザの履歴 <span></span></summary><input type="search" aria-label="履歴を検索" placeholder="保存した内容を検索"><div data-list></div>';
  root.append(panel);
  // Remember which tools were really used, newest first, for the top page.
  root.addEventListener(
    "input",
    () => {
      const id = document.querySelector("article").dataset.id;
      try {
        const ids = JSON.parse(localStorage.getItem("recent-tools") || "[]");
        localStorage.setItem(
          "recent-tools",
          JSON.stringify([id, ...ids.filter((x) => x !== id)].slice(0, 4)),
        );
      } catch {}
    },
    { once: true },
  );
  const status = $("small"),
    query = $(".records input");
  function read() {
    const items = JSON.parse(localStorage.getItem(key) || "[]");
    if (!Array.isArray(items)) throw Error();
    return items;
  }
  function render() {
    const target = $("[data-list]");
    target.replaceChildren();
    try {
      const items = read(),
        needle = query.value.trim().normalize("NFKC").toLowerCase();
      const hits = items.filter((r) =>
        [r.text, ...r.values, r.date]
          .join(" ")
          .normalize("NFKC")
          .toLowerCase()
          .includes(needle),
      );
      $(".records span").textContent = hits.length + "件";
      if (!hits.length)
        target.textContent = items.length
          ? "該当する履歴はありません。"
          : "履歴に保存すると、ここから入力を呼び出せます。";
      for (const item of hits) {
        const row = document.createElement("div"),
          open = document.createElement("button"),
          del = document.createElement("button");
        open.textContent =
          item.date +
          "　" +
          (item.values.find((v) => v.trim()) || "").slice(0, 35) +
          "　" +
          item.text.split("\n")[0];
        open.onclick = () => {
          root.loadRecord(item);
          root.scrollIntoView({ block: "start" });
        };
        del.textContent = "削除";
        del.onclick = () => {
          if (!confirm("この履歴を削除しますか？")) return;
          try {
            localStorage.setItem(
              key,
              JSON.stringify(read().filter((r) => r.id !== item.id)),
            );
            render();
          } catch {
            status.textContent = "削除できませんでした。";
          }
        };
        row.append(open, del);
        target.append(row);
        const snapshot = document.createElement("details"),
          title = document.createElement("summary"),
          content = document.createElement("div");
        title.textContent = "保存時の結果";
        content.style.whiteSpace = "pre-wrap";
        content.textContent = item.text;
        snapshot.append(title, content);
        target.append(snapshot);
      }
    } catch {
      target.textContent = "履歴にアクセスできません。";
    }
  }
  const valid = () => !$("[data-copy-result],[data-copy]").disabled;
  function sync() {
    for (const btn of actions.children) btn.disabled = !valid();
  }
  new MutationObserver(sync).observe($("[data-copy-result],[data-copy]"), {
    attributes: true,
    attributeFilter: ["disabled"],
  });
  sync();
  $("[data-keep]").onclick = () => {
    if (!valid()) return;
    try {
      const record = {
        ...root.capture(),
        text: text(),
        date: new Date().toLocaleString("ja-JP"),
        id: crypto.randomUUID(),
      };
      localStorage.setItem(key, JSON.stringify([record, ...read()]));
      query.value = "";
      panel.open = true;
      render();
      status.textContent = "このブラウザの履歴に保存しました。";
    } catch {
      status.textContent =
        "保存できません。空き容量やブラウザ設定を確認してください。";
    }
  };
  $("[data-export]").onclick = () => {
    if (!valid()) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([text()], { type: "text/plain;charset=utf-8" }),
    );
    a.download = key + ".txt";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  // The input travels in the part of the address that browsers do not send to servers.
  const pack = (v) =>
    btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(v))))
      .replaceAll("+", "-")
      .replaceAll("/", "_")
      .replace(/=+$/, "");
  const unpack = (s) =>
    JSON.parse(
      new TextDecoder().decode(
        Uint8Array.from(
          atob(s.replaceAll("-", "+").replaceAll("_", "/")),
          (c) => c.charCodeAt(0),
        ),
      ),
    );
  $("[data-share]").onclick = async () => {
    if (!valid()) return;
    const { values, checked = [] } = root.capture();
    const link =
      location.href.split("#")[0] +
      "#" +
      root.id +
      "=" +
      pack(checked.length ? [values, checked] : [values]);
    if (link.length > 6000) {
      status.textContent =
        "入力が長くてリンクに入りません。テキスト保存を使ってください。";
      return;
    }
    try {
      await navigator.clipboard.writeText(link);
      status.textContent =
        "コピーしました。リンクを開いた人には、この入力が見えます。";
    } catch {
      window.prompt("入力つきリンクをコピー", link);
    }
  };
  function openShared() {
    const data = location.hash.match(/^#(?:tool|memo)=([\w-]+)$/)?.[1];
    if (!data) return;
    history.replaceState(null, "", "#" + root.id);
    try {
      const [values, checked = []] = unpack(data);
      const texts = (v) =>
        Array.isArray(v) &&
        v.every((x) => typeof x === "string" && x.length <= 3000);
      if (
        !texts(values) ||
        !texts(checked) ||
        values.length !== root.capture().values.length
      )
        throw Error();
      root.loadRecord({ values, checked });
      status.textContent = "リンクに入っていた入力を表示しています。";
    } catch {
      status.textContent =
        "リンクの入力を読み取れませんでした。途中で切れていないか確認してください。";
    }
    root.scrollIntoView({ block: "start" });
  }
  addEventListener("hashchange", openShared);
  openShared();
  query.oninput = render;
  window.addEventListener("storage", (e) => {
    if (e.key === key) render();
  });
  render();
})();
