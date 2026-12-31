const fs = require("node:fs"),
  path = require("node:path");
const { inspect, run } = require("../docs/program");
const example = {
  kind: "custom",
  title: "ポスター面付け計算機",
  help: "用紙の寸法と余白から、正方形のラベルが何枚並ぶか計算します。寸法はすべてmmで入力します。",
  labels: [
    "用紙の幅（mm）",
    "用紙の高さ（mm）",
    "四辺の余白（mm）",
    "ラベルの一辺（mm）",
  ],
  controls: ["number", "number", "number", "number"],
  bounds: [
    [1, 3000],
    [1, 3000],
    [0, 100],
    [1, 500],
  ],
  samples: ["210", "297", "5", "50"],
  alternate: ["210", "297", "10", "50"],
  outputs: [
    [
      "横の枚数",
      ["max", 0, ["floor", ["div", ["sub", "$0", ["mul", 2, "$2"]], "$3"]]],
      "枚",
    ],
    [
      "縦の枚数",
      ["max", 0, ["floor", ["div", ["sub", "$1", ["mul", 2, "$2"]], "$3"]]],
      "枚",
    ],
    [
      "合計",
      [
        "mul",
        ["max", 0, ["floor", ["div", ["sub", "$0", ["mul", 2, "$2"]], "$3"]]],
        ["max", 0, ["floor", ["div", ["sub", "$1", ["mul", 2, "$2"]], "$3"]]],
      ],
      "枚",
    ],
    [
      "配置の確認",
      [
        "if",
        ["lt", ["sub", ["min", "$0", "$1"], ["mul", 2, "$2"]], "$3"],
        "余白かラベルを小さくしてください",
        "余白の内側に左上から配置できます",
      ],
      "",
    ],
  ],
  test: [2, "20枚", "15枚"],
};
const instruction = `読者の具体的な作業を起点に専用ツールの計算・変換手順を一から設計する。題名だけ変えた既存ツールや単純なリスト比較、時間割、比例配分、優先順位、チェックリストは禁止。医療・投資・安全判断・機密情報を扱わない。
helpに専用ツールの具体的な操作と結果を書く。
toolフィールドの値は下の形式のオブジェクト。例の題材と式は再利用禁止。
${JSON.stringify(example)}
kindはcustom。helpは具体的な使い方。labelsとcontrols、bounds、samples、alternateは同じ長さで2〜8項目。全項目を計算に利用。controlsはnumber,text,area,date,timeまたは選択肢の文字列配列。boundsはnumberなら[最小,最大]、それ以外はnull。samplesとalternateは全て文字列、現実的な2例で入力を1か所だけ変更。
outputsは3〜8個の[日本語の見出し,式,単位または空文字]。式は数値、固定文字列、入力参照"$0"（0始まり）、または入れ子の["演算子",引数...]。他の出力は参照できない。数値結果は最大で小数4桁。判断を変える具体的な条件分岐か行ごとの加工が必須。
演算子は以下のみ。2引数 add sub mul div mod min max eq lt gt lte gte and or contains split join at days(開始日,終了日) shift(日付,日数)。1引数 round ceil floor abs not num len lower lines unique sort sum minutes(時刻) clock(分)。3引数 if(条件,真の結果,偽の結果) replace(文,対象,置換後) cut(文,開始,終了)。catは複数文字列の連結。mapとfilterは配列と"$item"を使う式を取る。配列の結果はjoinで文字列にする。記号やJavaScriptは禁止。
testは[変化する出力の番号（0始まり）,例1のその結果と単位,例2のその結果と単位]。必ず手計算して検算。全ての文字列はURLやHTMLを含めない。`;
function requireValid(v, msg) {
  if (!v) throw Error(msg);
}
const clean = (s) =>
  typeof s === "string" &&
  s.length <= 400 &&
  !/[<>@\u0000-\u0009\u202a-\u202e]|https?:|www\.|\]\(|```/i.test(s);
const jp = (s) =>
  clean(s) &&
  /[ぁ-んァ-ヶ一-龠]/.test(s) &&
  s.length <= 40 &&
  !/[\r\n]/.test(s);
function signature(spec) {
  return spec.outputs
    .map(([, expr]) =>
      JSON.stringify(inspect(expr, spec.labels.length)).replace(/\$\d+/g, "$"),
    )
    .sort();
}
function novel(spec, dir) {
  const current = signature(spec);
  for (const prev of [
    example,
    ...(fs.existsSync(dir)
      ? fs
          .readdirSync(dir)
          .filter((x) => /^\d{4}-\d\d-\d\d\.json$/.test(x))
          .map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")))
      : []),
  ]) {
    if (prev.kind !== "custom") continue;
    const old = signature(prev);
    const shared = new Set(current.filter((s) => old.includes(s))).size;
    requireValid(
      spec.title !== prev.title &&
        shared / Math.min(new Set(current).size, new Set(old).size) < 0.7,
      "既出の処理と重複。題材と式を作り直す",
    );
  }
}
function validate(spec) {
  const {
    kind,
    title,
    help,
    labels,
    controls,
    bounds,
    samples,
    alternate,
    outputs,
    test,
  } = spec;
  requireValid(
    kind === "custom" && jp(title) && clean(help) && help.length >= 15,
    "ツール名と使い方を確認",
  );
  requireValid(
    JSON.stringify(spec).length <= 9000,
    "ツール設定が長すぎる。式を短くする",
  );
  const missing = Object.entries({
    labels,
    controls,
    bounds,
    samples,
    alternate,
    outputs,
    test,
  }).filter(([, v]) => !Array.isArray(v));
  requireValid(
    !missing.length,
    "toolの中の次の項目を配列にする: " + missing.map(([k]) => k).join(", "),
  );
  const n = labels.length;
  requireValid(
    n >= 2 &&
      n <= 8 &&
      labels.every(jp) &&
      new Set(labels).size === n &&
      [controls, bounds, samples, alternate].every((x) => x.length === n),
    "入力の数または名前が不正",
  );
  requireValid(
    samples.filter((v, i) => v !== alternate[i]).length === 1,
    "記入例の変更は1項目だけ",
  );
  controls.forEach((t, i) => {
    const choices = Array.isArray(t);
    requireValid(
      choices
        ? t.length >= 2 &&
            t.length <= 12 &&
            t.every((x) => clean(x) && x.trim() && !/[\n\r]/.test(x))
        : ["number", "text", "area", "time", "date"].includes(t),
      "未対応の入力形式",
    );
    const b = bounds[i];
    requireValid(
      t === "number"
        ? Array.isArray(b) &&
            b.length === 2 &&
            b.every(Number.isFinite) &&
            b[0] < b[1]
        : b === null,
      "boundsの形式を確認",
    );
    for (const v of [samples[i], alternate[i]]) {
      requireValid(
        clean(v) &&
          v.trim() === v &&
          v &&
          (t === "area" || (v.length <= 150 && !/[\r\n]/.test(v))),
        "記入例は空白のない文字列で指定",
      );
      if (t === "time")
        requireValid(/^([01]\d|2[0-3]):[0-5]\d$/.test(v), "時刻の形式が不正");
    }
  });
  requireValid(
    outputs.length >= 3 &&
      outputs.length <= 8 &&
      outputs.every(
        (r) =>
          Array.isArray(r) &&
          r.length === 3 &&
          jp(r[0]) &&
          clean(r[2]) &&
          r[2].length <= 15,
      ),
    "出力は見出し、式、単位を3組以上",
  );
  const shape = outputs.map(([, e]) => inspect(e, n));
  const flat = shape.flat(Infinity);
  requireValid(
    flat.filter((x) => ["map", "filter", "if"].includes(x)).length &&
      flat.filter((x) => !["s", "n"].includes(x) && !x.startsWith("$"))
        .length >= 4,
    "処理が単純。比較判断または行別変換を追加",
  );
  requireValid(
    new Set(shape.map((x) => JSON.stringify(x))).size >= 3 &&
      labels.every((_, i) => flat.includes("$" + i)),
    "入力をすべて使い3種類以上の結果を計算",
  );
  requireValid(
    outputs.flat(Infinity).every((v) => typeof v === "number" || clean(v)),
    "不正な出力文字列",
  );
  const cooked = {
    kind,
    title,
    help,
    labels,
    controls,
    bounds,
    samples,
    alternate,
    outputs,
    test,
  };
  const [index, first, second] = test;
  requireValid(
    test.length === 3 &&
      Number.isInteger(index) &&
      outputs[index] &&
      clean(first) &&
      clean(second) &&
      first !== second,
    "変化する出力と検算値を指定",
  );
  for (const [values, expected] of [
    [samples, first],
    [alternate, second],
  ]) {
    const out = run({ ...cooked, outputs: [outputs[index]] }, values).text;
    requireValid(
      out === outputs[index][0] + "　" + expected,
      "検算が不一致。例" +
        (expected === first ? 1 : 2) +
        "の「" +
        outputs[index][0] +
        "」はtestで「" +
        expected +
        "」、式の結果は「" +
        out.slice(outputs[index][0].length + 1, 80) +
        "」。手計算し直し、間違っている方を直す",
    );
    run(cooked, values);
  }
  return cooked;
}
function describe(spec) {
  return [
    "実際に動く専用ツール",
    spec.title,
    spec.help,
    ...[spec.samples, spec.alternate].map(
      (values) =>
        spec.labels.map((name, i) => name + "=" + values[i]).join("、") +
        "\n" +
        run(spec, values).text,
    ),
  ].join("\n");
}
module.exports = { instruction, validate, novel, describe, example };
