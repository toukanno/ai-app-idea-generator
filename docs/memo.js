const memo = document.querySelector("#memo");
if (memo) {
  const fields = [...memo.querySelectorAll("textarea")];
  const preview = memo.querySelector("pre");
  const notice = memo.querySelector("[role=status]");
  const key = "tsuzuki-memo-v1";
  const examples = [
    "Editor.tsx で保存を1回押すと、通知が2件。通信は1件。",
    "成功時の通知とクリック時の通知が両方動く？",
    "通知関数に console.trace() を入れ、保存を1回押して呼び出し元を比べる。",
  ];
  const labels = ["確認済み", "未確認", "次の一手"];
  function update() {
    preview.textContent = fields
      .map((f, n) => labels[n] + "：" + (f.value.trim() || "—"))
      .join("\n");
    memo.querySelector("[data-copy]").disabled = !fields.some((f) =>
      f.value.trim(),
    );
  }
  function save() {
    update();
    try {
      localStorage.setItem(key, JSON.stringify(fields.map((f) => f.value)));
      notice.textContent = "このブラウザに保存しました";
    } catch {
      notice.textContent = "保存できません。閉じる前にコピーしてください。";
    }
  }
  function restore(values) {
    fields.forEach((f, n) => (f.value = values[n] || ""));
    update();
  }
  try {
    const values = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(values)) restore(values);
  } catch {}
  fields.forEach((f) => f.addEventListener("input", save));
  let previous;
  memo.querySelector("[data-example]").onclick = () => {
    previous ??= fields.map((f) => f.value);
    restore(examples);
    memo.querySelector("[data-undo]").hidden = false;
    notice.textContent = "記入例を表示中。入力すると保存されます。";
  };
  memo.querySelector("[data-undo]").onclick = () => {
    restore(previous);
    previous = null;
    save();
    memo.querySelector("[data-undo]").hidden = true;
  };
  memo.querySelector("[data-copy]").onclick = async () => {
    try {
      await navigator.clipboard.writeText(preview.textContent);
      notice.textContent = "3行をコピーしました";
    } catch {
      window.prompt("メモをコピー", preview.textContent);
    }
  };
  memo.querySelector("[data-clear]").onclick = () => {
    if (!confirm("このブラウザに保存したメモを消去しますか？")) return;
    try {
      localStorage.removeItem(key);
    } catch {
      notice.textContent = "消去に失敗しました";
      return;
    }
    previous = null;
    restore([]);
    memo.querySelector("[data-undo]").hidden = true;
    notice.textContent = "消去しました";
  };
  memo.capture = () => ({ values: fields.map((f) => f.value) });
  memo.loadRecord = (r) => {
    previous = fields.map((f) => f.value);
    restore(r.values);
    memo.querySelector("[data-undo]").hidden = false;
    notice.textContent = "履歴を表示中。編集すると下書きに保存されます。";
  };
  update();
}
