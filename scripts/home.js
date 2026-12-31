const i = require("./icons.json");
const { run } = require("../docs/program");
const archive = require("../docs/archive");
const { compute } = require("../docs/tool");
const blurbs = {
  memo: "中断した作業の続きを3行で整理",
  timeline: "開始時刻と所要時間から時間割を作成",
  difference: "必要な食材と在庫から買うものを抽出",
  split: "合計を重みに応じて配分",
  priority: "効果と手間を比べて順番を決定",
  checklist: "完了した項目と残りの作業を確認",
  sleepLog: "最大7回の就寝・起床時刻をグラフ化",
  habit: "達成率と連続日数を7日間で集計",
  mood: "朝・昼・夜の気分をグラフで比較",
  field: "観察記録と次に見たい特徴を整理",
  meal: "在庫と調理時間で12品から検索",
  recipe: "人数で分量を換算してレシピを保存",
  mix: "2つの工夫から3通りの試作案を作成",
  skills: "必須と歓迎に分けてスキルを比較",
};
// Run the tool's own example, so every tile shows a real result and not a drawing.
function example(tool) {
  const { kind, samples } = tool;
  if (kind === "memo")
    return { figure: "3行", label: "再開カード", rows: [0.9, 0.7, 1] };
  if (kind === "custom") {
    const [n, a, b] = tool.test;
    const pair = [a, b].map(parseFloat);
    const top = Math.max(...pair);
    return {
      label: tool.outputs[n][0],
      figure: a,
      bars:
        pair.every((v) => v >= 0) && top ? pair.map((v) => ["", v / top]) : [],
    };
  }
  const values = (samples || []).slice();
  if (kind === "habit") {
    const days = archive.week();
    values[2] = values[2]
      .split(",")
      .map((n) => days[n])
      .join(",");
  }
  const { text, bars = [] } = tool.controls
    ? archive.run(kind, values)
    : compute(kind, values);
  const [head, ...rest] = text.split("\n");
  const parts = /^\d/.test(head)
    ? null
    : head.match(/^(.*?)[\s　]+([+-]?\d.*)$/);
  return {
    label: parts?.[1] || "",
    figure: parts?.[2] || head,
    bars,
    rows: rest
      .filter(Boolean)
      .slice(0, 4)
      .map((x) => Math.min(1, x.length / 20)),
  };
}
function chart(kind, bars = [], rows = []) {
  if (!bars.length)
    return `<span class="mini text" aria-hidden="true">${rows.map((v) => `<i style="--v:${+v.toFixed(2)}"></i>`).join("")}</span>`;
  const top = kind === "sleepLog" ? Math.max(...bars.map((b) => b[1])) : 1;
  const type =
    kind === "timeline" || kind === "split"
      ? "strip"
      : bars.length < 3
        ? "rows"
        : "cols";
  return `<span class="mini ${type}" aria-hidden="true">${bars
    .slice(0, 7)
    .map((b) => `<i style="--v:${+(b[1] / top).toFixed(3)}"></i>`)
    .join("")}</span>`;
}
// The newest generated tool, switchable between its two verified examples.
function bench(entry, esc) {
  if (!entry) return "";
  const { title, labels, samples, alternate, outputs, test } = entry.tool;
  const changed = samples.findIndex((v, n) => v !== alternate[n]);
  const results = [samples, alternate].map((values) =>
    outputs.map(
      (row) =>
        run({ ...entry.tool, outputs: [row] }, values).text.slice(
          row[0].length + 1,
        ) || "",
    ),
  );
  const rows = outputs
    .map((row, n) => ({ name: row[0], n, a: results[0][n], b: results[1][n] }))
    .filter((r) => r.n !== test[0])
    .sort((x, y) => Number(y.a !== y.b) - Number(x.a !== x.b))
    .slice(0, 3);
  const swap = (a, b) =>
    `<span data-a="${esc(a)}" data-b="${esc(b)}">${esc(a)}</span>`;
  return `<section class="bench" aria-labelledby="bench-title"><div class="bench-head"><h2 id="bench-title">${esc(title)}</h2><span>新着ツール</span></div>
<dl class="given">${labels
    .map(
      (label, n) =>
        `<div><dt>${esc(label)}</dt><dd>${n === changed ? `<span class="switch"><button aria-pressed="true" data-bench="a">${esc(samples[n])}</button><button aria-pressed="false" data-bench="b">${esc(alternate[n])}</button></span>` : esc(samples[n])}</dd></div>`,
    )
    .join("")}</dl>
<div class="readout" aria-live="polite"><p>${esc(outputs[test[0]][0])}<strong>${swap(test[1], test[2])}</strong></p><dl>${rows.map((r) => `<div><dt>${esc(r.name)}</dt><dd>${swap(r.a, r.b)}</dd></div>`).join("")}</dl></div>
<a href="${entry.href}#tool">自分の条件で計算する ${i.ArrowRight}</a></section>`;
}
module.exports = function home(entries, esc) {
  const tools = entries.filter((e) => e.tool);
  const tiles = tools
    .map((e) => {
      const { kind, title, labels = [], samples = [], help = "" } = e.tool;
      const desc =
        kind === "custom"
          ? help.split("。")[0]
          : kind === "difference" && e.id !== "2026-03-16"
            ? labels.join("と") + "の差を抽出"
            : kind === "timeline" && e.id !== "2026-03-17"
              ? labels[1] + "から時間割を作成"
              : blurbs[kind];
      const { label, figure, bars, rows } = example(e.tool);
      return `<a class="tile ${kind}" data-id="${e.id}" data-text="${esc([...labels, ...samples].join(" ").replace(/\s+/g, " "))}" href="${e.href}#${kind === "memo" ? "memo" : "tool"}"><div class="sample"><span>${esc(label)}</span><b>${esc(figure)}</b>${chart(kind, bars, rows)}</div><h3>${esc(title)}</h3><p>${esc(desc)}</p></a>`;
    })
    .join("");
  return `<div class="mast"><div class="pitch"><h1>アイデアを、<br><em>使えるかたちに。</em></h1><p>AIが考えたアプリの企画と、今すぐ試せるミニツール。<br>日々の小さな不便から、次に作るものを見つけよう。</p><div class="jump"><a href="#lab">ツールを使う ${i.ArrowRight}</a><a href="#ideas">アイデアを探す</a></div></div>${bench(
    tools.find((e) => e.tool.kind === "custom"),
    esc,
  )}</div>
<<<<<<< HEAD
<section id="lab"><div class="labtitle"><h2>すぐに使えるツール</h2><span>登録不要・無料。数字は記入例の結果です</span><button id="expand" hidden></button></div><div class="shelf">${tiles}</div></section>`;
=======
<section id="recent" hidden><h2>最近使ったツール</h2><div></div></section>
<section id="lab"><div class="labtitle"><h2>すぐに使えるツール</h2><span>登録不要・無料。一度開いたツールは電波がなくても使えます</span><button id="expand" hidden></button></div><div class="shelf">${tiles}</div></section>`;
>>>>>>> claude/modern-redesign
};
