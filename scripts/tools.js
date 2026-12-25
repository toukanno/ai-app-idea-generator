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
const formats = {
  difference: [
    "買い忘れ防止リスト",
    ["必要な食材", "在庫"],
    ["卵、牛乳、小麦粉", "牛乳、バター"],
  ],
  timeline: [
    "復習時間割",
    ["開始時刻", "学習項目と分数"],
    ["20:00", "英単語,10\n音読,20\nテスト,5"],
  ],
  split: [
    "読書時間の配分表",
    ["使える時間（分）", "本と重み"],
    ["45", "技術書,3\n小説,2\n雑誌,1"],
  ],
  priority: [
    "改善候補の優先順位",
    ["改善案と効果と手間"],
    ["起動の短縮,5,3\nボタンの移動,4,1\n検索の追加,5,4"],
  ],
  checklist: ["出発前チェック", ["持ち物"], ["財布\n鍵\n定期券\n折り畳み傘"]],
};
function toolPrompt(day) {
  const kind =
    Object.keys(formats)[
      Math.floor(Date.parse(day) / 86400000) % Object.keys(formats).length
    ];
  const [title, labels, samples] = formats[kind];
  return {
    kind,
    instruction: `今日の題材は次の処理が実際に役に立つ具体的な場面に限定する。処理：${instructions[kind]}
記事の「最初に作る機能」にツール名をそのまま入れ、入力と結果を書く。医療・投資・安全判断・機密情報を扱わない。
Markdownの最後に独立した行で ## ツール設定 と書き、続けてJSONを1個だけ書く。形式例：${JSON.stringify({ kind, title, labels, samples })}
kindと配列の長さは変えない。例とは異なる題材で、titleは用途のわかる短い名前、labelsは入力欄の名前、samplesは記事専用の現実的な記入例。数字は正の整数。複数行はJSONの\\nで区切る。プログラム、URL、装飾は禁止。`,
  };
}
const engine = require("../docs/tool.js");
function validate(spec) {
  if (
    !spec ||
    !Object.hasOwn(formats, spec.kind) ||
    typeof spec.kind !== "string"
  )
    throw Error("Unknown tool");
  const length = formats[spec.kind][1].length;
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
function parse(raw, expected) {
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
    spec.kind !== expected ||
    !idea
      .split(/^## 最初に作る機能\s*$/m)[1]
      ?.split(/^## /m)[0]
      .includes(spec.title)
  )
    throw Error("Tool does not match idea");
  return { idea, spec };
}
function readTool(id, dir = path.join(__dirname, "../tools")) {
  const f = path.join(dir, id + ".json");
  if (fs.existsSync(f)) return validate(JSON.parse(fs.readFileSync(f, "utf8")));
  if (id === "2026-12-26") return { kind: "memo", title: "つづきメモ" };
  if (id > "2026-12-26") throw Error("Missing tool: " + id);
  return null;
}
function linkFor(id, spec) {
  if (!spec || !/^\d{4}-\d\d-\d\d$/.test(id))
    throw Error("Missing tool or date");
  return (
    "https://toukanno.github.io/ai-app-idea-generator/ideas/" +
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
    return fs.readFileSync(path.join(__dirname, "memo.html"), "utf8");
  return `<section id="tool" data-kind="${spec.kind}" data-settings="${esc(JSON.stringify(spec))}" aria-labelledby="tool-title">
 <div class="tool-head"><h2 id="tool-title">${esc(spec.title)}</h2><button data-demo>記入例を試す</button></div>
 <p>${instructions[spec.kind]}</p><div class="tool-body"><div>${spec.labels
   .map((label, n) => {
     const type =
       n === 0 ? { timeline: "time", split: "number" }[spec.kind] : null;
     return `<label>${esc(label)}${type ? `<input type="${type}" min="${type === "number" ? "1" : "00:00"}">` : `<textarea rows="${spec.labels.length === 1 ? 6 : 3}" maxlength="3000" placeholder="${esc(spec.samples[n])}"></textarea>`}</label>`;
   })
   .join(
     "",
   )}<div class="tool-row"><button data-restore hidden>入力に戻す</button><button data-reset>クリア</button></div></div>
 <div class="tool-result"><h3>結果</h3><div data-checks></div><pre aria-live="polite">入力すると結果が表示されます</pre><button data-copy-result disabled>結果をコピー</button></div></div>
 <small role="status">ブラウザ内で処理します。入力は送信・保存されません。</small></section><script defer src="../tool.js"></script>`;
}
module.exports = {
  instructions,
  toolPrompt,
  validate,
  parse,
  readTool,
  linkFor,
  footer,
  render,
};
