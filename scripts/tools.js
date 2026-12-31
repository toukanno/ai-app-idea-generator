const fs = require("node:fs");
const path = require("node:path");
const instructions = {
  difference:
    "2つのリストを照合して、1つ目にだけある項目を抽出します。改行か読点で区切ってください。数量の計算はしません。",
  timeline:
    "開始時刻から各作業の開始と終了を計算します。1行に「作業名,分数」の形式で入力してください。",
  split:
    "合計を重みに応じて整数で配分します。1行に「項目名,重み」の形式で入力してください。端数の大きい順に余りを配ります。",
  priority:
    "効果を手間で割った値が高い順に並べます。1行に「項目名,効果,手間」の形式で、効果と手間を1〜5で入力してください。",
  checklist:
    "1行に1項目を入力してチェックを付けると、進み具合と残りの項目がわかります。",
};
const { damaged } = require("./quality");
const program = require("./program");
const asset = require("./asset");
const legacyLengths = {
  difference: 2,
  timeline: 2,
  split: 2,
  priority: 1,
  checklist: 1,
};
const engine = require("../docs/tool.js");
function validate(spec) {
  if (spec?.kind === "custom") return program.validate(spec);
  if (
    !spec ||
    !Object.hasOwn(legacyLengths, spec.kind) ||
    typeof spec.kind !== "string"
  )
    throw Error("Unknown tool");
  const length = legacyLengths[spec.kind];
  if (
    !Array.isArray(spec.labels) ||
    !Array.isArray(spec.samples) ||
    spec.labels.length !== length ||
    spec.samples.length !== length
  )
    throw Error("Invalid fields");
  for (const s of [spec.title, ...spec.labels, ...spec.samples]) {
    if (
      typeof s !== "string" ||
      !s.trim() ||
      s.length > 400 ||
      /[<>@\u0000-\u0009\u202a-\u202e]|https?:|www\.|\]\(|```/i.test(s)
    )
      throw Error("Unsafe tool data");
  }
  if (
    [spec.title, ...spec.labels].some(
      (s) => s.length > 32 || s.includes("\n") || !/[ぁ-んァ-ヶ一-龠]/.test(s),
    )
  )
    throw Error("Invalid title");
  const result = engine.compute(spec.kind, spec.samples);
  if (
    result.count < 1 ||
    (spec.kind === "difference" &&
      result.count === engine.list(spec.samples[0]).length) ||
    (spec.kind !== "difference" && result.count < 2)
  )
    throw Error("Unhelpful example");
  return {
    kind: spec.kind,
    title: spec.title,
    labels: spec.labels,
    samples: spec.samples,
  };
}
function parse(raw, dir = "tools") {
  if (damaged.test(raw)) throw Error("文字化けか日本語以外の文字があります");
  if (raw.trim().startsWith("{")) {
    const { name, summary, features, target, price, experiment, tool } =
      JSON.parse(raw);
    if (
      !Array.isArray(features) ||
      features.length < 3 ||
      features.length > 6 ||
      ![name, summary, target, price, experiment, ...features].every(
        (x) => typeof x === "string" && x.trim() && !/[\n\r]/.test(x),
      )
    )
      throw Error("name,summary,features,target,price,experimentの形式を確認");
    const spec = validate(tool);
    if (spec.kind !== "custom") throw Error("専用ツールが必要です");
    raw = [
      "# " + name,
      "## 概要",
      summary,
      "## 主な機能",
      ...features.map((s) => "- " + s),
      "## 想定ユーザー",
      target,
      "## 収益化のアイデア",
      price,
      "## 最初に作る機能",
      spec.title + "。" + spec.help,
      "## 最初の検証",
      experiment,
      "## ツール設定",
      JSON.stringify(spec),
    ].join("\n");
  }
  const parts = raw.split(/^## ツール設定[ \t]*$/m);
  if (parts.length !== 2) throw Error("Missing tool settings");
  const spec = validate(
    JSON.parse(
      parts[1]
        .trim()
        .replace(/^```(?:json)?\s*/, "")
        .replace(/```$/, ""),
    ),
  );
  const idea = parts[0].trim();
  if (
    spec.kind !== "custom" ||
    !idea
      .split(/^## 最初に作る機能\s*$/m)[1]
      ?.split(/^## /m)[0]
      .includes(spec.title)
  )
    throw Error("Tool does not match idea");
  program.novel(spec, dir);
  return { idea, spec };
}
function readTool(id, dir = path.join(__dirname, "../tools")) {
  const f = path.join(dir, id + ".json");
  if (fs.existsSync(f)) {
    const spec = validate(JSON.parse(fs.readFileSync(f, "utf8")));
    if (id > "2026-12-26" && spec.kind !== "custom")
      throw Error("専用ツールが必要です");
    return spec;
  }
  if (id === "2026-12-26") return { kind: "memo", title: "つづきメモ" };
  const archived = require("./archive")[id];
  if (!archived) throw Error("Missing tool: " + id);
  return archived;
}
function linkFor(id, spec) {
  if (!spec || !/^\d{4}-\d\d-\d\d$/.test(id))
    throw Error("Missing tool or date");
  return (
    require("./base") +
    "ideas/" +
    id +
    ".html#" +
    (spec.kind === "memo" ? "memo" : "tool")
  );
}
function footer(id, spec) {
  return (
    "---\n\n" + spec.title + "を試す（登録不要・無料）\n" + linkFor(id, spec)
  );
}
function render(spec, esc) {
  if (!spec) return "";
  if (spec.kind === "memo")
    return fs
      .readFileSync(path.join(__dirname, "memo.html"), "utf8")
      .replace("memo.js?v=studio", asset("memo.js"));
  return `<section id="tool" data-kind="${spec.kind}" data-settings="${esc(JSON.stringify(spec))}" aria-labelledby="tool-title">
 <div class="tool-head"><h2 id="tool-title">${esc(spec.title)}</h2><div class="examples"><button data-demo>記入例を試す</button>${spec.kind === "custom" ? "<button data-compare>条件を変えて比較</button>" : ""}</div></div>
 <p>${esc(spec.help || instructions[spec.kind])}</p><div class="tool-body"><div class="inputs">${require("./controls")(spec, esc)}<div class="tool-row"><button data-restore hidden>入力に戻す</button><button data-reset>クリア</button></div></div>
 <div class="tool-result"><h3>結果</h3><div data-metrics></div><pre aria-live="polite">入力すると結果が表示されます</pre><div data-chart></div><div data-checks></div><button data-copy-result disabled>結果をコピー</button></div></div>
 <small role="status">入力は外部に送信しません。書きかけの入力はタブを閉じるまで、保存した履歴はこのブラウザに残ります。</small></section>${spec.kind === "custom" ? `<script defer src="../${asset("program.js")}"></script>` : spec.controls ? `<script defer src="../${asset("archive.js")}"></script>` : ""}<script defer src="../${asset("tool.js")}"></script>`;
}
module.exports = {
  instructions,
  program,
  validate,
  parse,
  readTool,
  linkFor,
  footer,
  render,
};
