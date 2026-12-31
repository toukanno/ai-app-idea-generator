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
        items: missing,
        count: missing.length,
        text: missing.length
          ? "残り " +
            missing.filter((x) => !checked.has(x)).length +
            "件\n" +
            missing
              .filter((x) => !checked.has(x))
              .map((v) => "・" + v)
              .join("\n")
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
        bars: rows.map((r) => [r.name, r.a / (t - h * 60 - m), r.a + "分"]),
        text: "合計 " + (t - h * 60 - m) + "分\n" + lines.join("\n"),
      };
    }
    if (kind === "priority") {
      rows.sort((x, y) => y.a / y.b - x.a / x.b);
      return {
        count,
        bars: rows.map((r) => [r.name, r.a / r.b / 5, (r.a / r.b).toFixed(2)]),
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
      bars: rows.map((r) => [r.name, r.value / total, r.value + ""]),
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
  const fields = [...root.querySelectorAll("[data-field]")];
  const week = $("[data-week]");
  if (week) {
    const days = ArchiveTools.week();
    spec.samples[2] = spec.samples[2]
      .split(",")
      .map((n) => days[n])
      .join(",");
    for (const day of days) {
      const btn = document.createElement("button");
      btn.textContent = day.slice(5).replace("-", "/");
      btn.dataset.day = day;
      btn.onclick = () => {
        const dates = new Set(list(fields[2].value));
        if (!dates.delete(day)) dates.add(day);
        fields[2].value = [...dates].join(",");
        update();
      };
      week.querySelector("div").append(btn);
    }
  }
  const values = () => fields.map((f) => f.value);
  let checked = new Set(),
    backup;
  const message = $("small").textContent;
  // Unfinished input survives a reload in this tab only.
  const draft = "tool-draft-" + location.pathname;
  function keepDraft() {
    try {
      sessionStorage.setItem(
        draft,
        JSON.stringify({ values: values(), checked: [...checked] }),
      );
    } catch {}
  }
  function update(rebuild = true) {
    $("small").textContent = message;
    if (rebuild) $("[data-checks]").replaceChildren();
    try {
      const chart = $("[data-chart]");
      chart.replaceChildren();
      if (week)
        for (const btn of week.querySelectorAll("button"))
          btn.setAttribute(
            "aria-pressed",
            list(fields[2].value).includes(btn.dataset.day),
          );
      const metrics = $("[data-metrics]");
      metrics.replaceChildren();
      const result =
        spec.kind === "custom"
          ? ToolProgram.run(spec, values())
          : spec.controls
            ? ArchiveTools.run(spec.kind, values())
            : compute(spec.kind, values(), checked);
      // Every line of a generated tool is a cell; its key figure comes first.
      const cells = (result.rows || []).map((r, n) => [
        ...r,
        n === spec.test?.[0],
      ]);
      cells.sort((x, y) => y[3] - x[3] || y[2] - x[2]);
      for (const [name, display, numeric, key] of cells) {
        const cell = document.createElement("div"),
          value = document.createElement("strong");
        cell.className = key ? "key" : numeric ? "" : "words";
        value.textContent = display;
        cell.append(name, value);
        metrics.append(cell);
      }
      for (const [title, value, caption] of result.bars || []) {
        const row = document.createElement("div"),
          bar = document.createElement("i"),
          label = document.createElement("span");
        bar.style.setProperty("--v", value);
        label.textContent = caption;
        row.append(title, bar, label);
        chart.append(row);
      }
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
      root.dataset.valid = "yes";
      $("[data-copy-result]").disabled = false;
    } catch (e) {
      root.dataset.valid = "no";
      $("pre").textContent = e.message;
      $("[data-copy-result]").disabled = true;
    }
    keepDraft();
  }
  function fill(data, selection = new Set()) {
    fields.forEach(
      (f, n) => (f.value = data[n] || f.options?.[0]?.value || ""),
    );
    checked = selection;
    update();
  }
  fields.forEach((f) => (f.oninput = () => update()));
  $("[data-demo]").onclick = () => {
    if (!backup) backup = [values(), new Set(checked)];
    fill(spec.samples);
    $("[data-restore]").hidden = false;
  };
  if (spec.kind === "custom") {
    const btn = $("[data-compare]");
    const idx = spec.samples.findIndex((v, i) => v !== spec.alternate[i]);
    btn.textContent =
      spec.labels[idx] + "を" + spec.alternate[idx] + "に変更して比較";
    btn.onclick = () => {
      if (!backup) backup = [values(), new Set(checked)];
      fill(spec.alternate);
      $("[data-restore]").hidden = false;
      $("small").textContent =
        "記入例との比較　" +
        spec.outputs[spec.test[0]][0] +
        "　" +
        spec.test[1] +
        " → " +
        spec.test[2];
    };
  }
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
  root.capture = () => ({ values: values(), checked: [...checked] });
  root.loadRecord = (r) => {
    backup = [values(), new Set(checked)];
    fill(r.values, new Set(r.checked));
    $("[data-restore]").hidden = false;
  };
  if (week)
    week
      .querySelectorAll("button")
      .forEach((btn) => btn.setAttribute("aria-pressed", "false"));
  if (spec.kind === "timeline") {
    const extra = document.createElement("div");
    extra.className = "quick";
    extra.innerHTML =
      '<label>作業名<input maxlength="70" placeholder="答え合わせ"></label><label>分<input type="number" min="1" max="1440" value="5"></label><button>行を追加</button>';
    const [name, mins] = extra.querySelectorAll("input");
    extra.querySelector("button").onclick = () => {
      if (!name.value.trim() || /[,，、]/.test(name.value)) {
        $("small").textContent = "カンマを含まない作業名を入力してください。";
        name.focus();
        return;
      }
      if (!mins.value || !mins.checkValidity()) {
        $("small").textContent = "1〜1440分で入力してください。";
        mins.focus();
        return;
      }
      const next = [
        fields[1].value.trim(),
        name.value.trim() + "," + mins.value,
      ]
        .filter(Boolean)
        .join("\n");
      if (next.length > 3000) {
        $("small").textContent = "入力の上限は3000文字です。";
        return;
      }
      fields[1].value = next;
      name.value = "";
      update();
    };
    $(".tool-row").before(extra);
  }
  try {
    const kept = JSON.parse(sessionStorage.getItem(draft));
    const blank = fields.map((f) => f.options?.[0]?.value || "");
    if (kept?.values.some((v, n) => v !== blank[n]))
      fill(kept.values, new Set(kept.checked));
  } catch {}
  root.dataset.ready = "yes";
})();
