(() => {
  const list = (s) => [
    ...new Set(
      s
        .split(/[、,，\n]/)
        .map((v) => v.normalize("NFKC").trim())
        .filter(Boolean),
    ),
  ];
  function number(s, max = 1000000) {
    if (!/^[1-9]\d*$/.test(s) || Number(s) > max)
      throw Error("1〜" + max + "の整数を入力してください。");
    return Number(s);
  }
  function compute(kind, values, checked = new Set()) {
    let items = list(values.at(-1));
    if (!items.length && kind !== "difference")
      throw Error("項目を入力してください。");
    if (kind === "difference") {
      const needed = list(values[0]);
      if (!needed.length) throw Error("1つ目の欄に項目を入力してください。");
      const missing = needed.filter((v) => !items.includes(v));
      return {
        count: missing.length,
        text: missing.length
          ? "残り " +
            missing.length +
            "件\n" +
            missing.map((v) => "・" + v).join("\n")
          : "すべて揃っています",
      };
    }
    if (kind === "checklist") {
      const left = items.filter((v) => !checked.has(v));
      return {
        items,
        count: items.length,
        text:
          `${items.length - left.length} / ${items.length} 完了\n` +
          (left.length ? "残り：" + left.join("、") : "すべて完了しました"),
      };
    }
    const rows = values
      .at(-1)
      .normalize("NFKC")
      .split("\n")
      .filter((s) => s.trim())
      .map((s, index) => {
        const [name, ...nums] = s.split(/[,、]/).map((v) => v.trim());
        if (!name || nums.length !== (kind === "priority" ? 2 : 1))
          throw Error(index + 1 + "行目の区切りを確認してください。");
        const [a, b] = nums.map((v) =>
          number(
            v,
            kind === "priority" ? 5 : kind === "timeline" ? 1440 : 1000000,
          ),
        );
        return { name, a, b };
      });
    const count = rows.length;
    if (kind === "timeline") {
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(values[0]))
        throw Error("開始時刻を指定してください。");
      const [h, m] = values[0].split(":").map(Number);
      let t = h * 60 + m;
      const fmt = (n) =>
        (n >= 1440 ? "+" + Math.floor(n / 1440) + "日 " : "") +
        String(Math.floor(n / 60) % 24).padStart(2, "0") +
        ":" +
        String(n % 60).padStart(2, "0");
      const lines = rows.map(
        (r) => fmt(t) + "–" + fmt((t += r.a)) + "　" + r.name,
      );
      return {
        count,
        text: "合計 " + (t - h * 60 - m) + "分\n" + lines.join("\n"),
      };
    }
    if (kind === "priority") {
      rows.sort((x, y) => y.a / y.b - x.a / x.b);
      return {
        count,
        text: rows
          .map((r, i) => i + 1 + ". " + r.name + "　" + (r.a / r.b).toFixed(2))
          .join("\n"),
      };
    }
    if (kind !== "split") throw Error("未対応の形式です");
    const total = number(values[0]),
      sum = rows.reduce((n, r) => n + r.a, 0);
    let left = total;
    for (const r of rows) {
      r.value = Math.floor((total * r.a) / sum);
      r.rem = (total * r.a) % sum;
      left -= r.value;
    }
    for (const r of [...rows].sort((x, y) => y.rem - x.rem).slice(0, left))
      r.value++;
    return {
      count,
      text:
        "合計 " +
        total +
        "\n" +
        rows.map((r) => r.name + "：" + r.value).join("\n"),
    };
  }
  if (typeof module !== "undefined") {
    module.exports = { compute, list };
    return;
  }
  const root = document.querySelector("#tool"),
    $ = (s) => root.querySelector(s);
  const spec = JSON.parse(root.dataset.settings);
  const fields = [
    ...root.querySelectorAll(".tool-body textarea,.tool-body input"),
  ];
  const values = () => fields.map((f) => f.value);
  let checked = new Set(),
    backup;
  const message = $("small").textContent;
  function update(rebuild = true) {
    $("small").textContent = message;
    if (rebuild) $("[data-checks]").replaceChildren();
    try {
      const result = compute(spec.kind, values(), checked);
      if (rebuild && result.items) {
        checked = new Set(result.items.filter((x) => checked.has(x)));
        for (const item of result.items) {
          const label = document.createElement("label"),
            box = document.createElement("input");
          box.type = "checkbox";
          box.checked = checked.has(item);
          box.onchange = () => {
            if (box.checked) checked.add(item);
            else checked.delete(item);
            update(false);
          };
          label.append(box, item);
          $("[data-checks]").append(label);
        }
      }
      $("pre").textContent = result.text;
      $("[data-copy-result]").disabled = false;
    } catch (e) {
      $("pre").textContent = e.message;
      $("[data-copy-result]").disabled = true;
    }
  }
  function fill(data, selection = new Set()) {
    fields.forEach((f, n) => (f.value = data[n] || ""));
    checked = selection;
    update();
  }
  fields.forEach((f) => (f.oninput = () => update()));
  $("[data-demo]").onclick = () => {
    if (!backup) backup = [values(), new Set(checked)];
    fill(spec.samples);
    $("[data-restore]").hidden = false;
  };
  $("[data-restore]").onclick = () => {
    fill(...backup);
    backup = null;
    $("[data-restore]").hidden = true;
  };
  $("[data-reset]").onclick = () => {
    if (!backup) backup = [values(), new Set(checked)];
    fill([]);
    $("[data-restore]").hidden = false;
  };
  $("[data-copy-result]").onclick = async () => {
    try {
      await navigator.clipboard.writeText($("pre").textContent);
      $("small").textContent = "結果をコピーしました";
    } catch {
      window.prompt("結果をコピー", $("pre").textContent);
    }
  };
  root.dataset.ready = "yes";
})();
