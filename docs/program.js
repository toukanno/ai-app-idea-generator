// A bounded expression interpreter shared by the builder and the in-page calculator.
// No code evaluation, object lookup, network access or user-supplied regular expressions.
((api) => {
  const arity = {
    add: 2,
    sub: 2,
    mul: 2,
    div: 2,
    mod: 2,
    min: 2,
    max: 2,
    round: 1,
    ceil: 1,
    floor: 1,
    abs: 1,
    eq: 2,
    lt: 2,
    gt: 2,
    lte: 2,
    gte: 2,
    and: 2,
    or: 2,
    not: 1,
    if: 3,
    len: 1,
    lower: 1,
    contains: 2,
    split: 2,
    join: 2,
    lines: 1,
    unique: 1,
    sort: 1,
    sum: 1,
    map: 2,
    filter: 2,
    num: 1,
    at: 2,
    replace: 3,
    cut: 3,
    days: 2,
    shift: 2,
    clock: 1,
    minutes: 1,
  };
  const check = (ok, msg = "入力の形式を確認してください。") => {
    if (!ok) throw Error(msg);
  };
  function inspect(expr, n, inside = false, depth = 0) {
    check(depth < 18, "式が深すぎます");
    if (typeof expr === "string") {
      if (expr.startsWith("$"))
        check(
          (inside && expr === "$item") ||
            (/^\$[0-9]+$/.test(expr) && +expr.slice(1) < n),
          "未定義の入力参照",
        );
      return expr.startsWith("$") ? expr : "s";
    }
    if (typeof expr === "number" && Number.isFinite(expr)) return "n";
    check(Array.isArray(expr), "式の形式が不正です");
    const [op, ...args] = expr;
    check(
      typeof op === "string" &&
        (op === "cat"
          ? args.length >= 2 && args.length <= 12
          : Object.hasOwn(arity, op) && args.length === arity[op]),
      "未対応の演算または引数の数: " +
        String(op).slice(0, 20) +
        " 引数" +
        args.length +
        "個",
    );
    return [
      op,
      ...args.map((a, i) =>
        inspect(
          a,
          n,
          inside || (i === 1 && ["map", "filter"].includes(op)),
          depth + 1,
        ),
      ),
    ];
  }
  function run(spec, values) {
    let budget = 16000;
    function num(x) {
      check(
        typeof x === "number" || (typeof x === "string" && x.trim() !== ""),
        "数値が必要です。",
      );
      check(
        Number.isFinite(+x) && Math.abs(+x) <= 1e14,
        "数値の範囲を確認してください。",
      );
      return +x;
    }
    const array = (v) => {
      check(Array.isArray(v), "一覧が必要です。");
      return v;
    };
    const date = (x) => {
      check(
        /^\d{4}-\d\d-\d\d$/.test(x) && Number.isFinite(Date.parse(x)),
        "日付を確認してください。",
      );
      return Date.parse(x);
    };
    const vars = values.map((x, i) => {
      const type = spec.controls[i],
        v = x.trim();
      check(v && v.length <= 3000, spec.labels[i] + "を入力してください。");
      if (Array.isArray(type)) check(type.includes(v));
      if (type === "number") {
        const value = num(v);
        const [lo, hi] = spec.bounds[i];
        check(
          value >= lo && value <= hi,
          spec.labels[i] + "は" + lo + "〜" + hi + "の範囲です。",
        );
        return value;
      }
      if (type === "date") date(v);
      return v;
    });
    function calc(x, item) {
      check(--budget > 0, "データを減らしてください。");
      if (!Array.isArray(x))
        return x === "$item"
          ? item
          : typeof x === "string" && x.startsWith("$")
            ? vars[+x.slice(1)]
            : x;
      const [op, ...args] = x;
      if (op === "if") return calc(args[calc(args[0], item) ? 1 : 2], item);
      if (op === "map" || op === "filter") {
        const rows = array(calc(args[0], item));
        check(rows.length <= 250, "250行以内で入力してください。");
        return rows[op]((v) => {
          const value = calc(args[1], v);
          check(
            !Array.isArray(value) && String(value).length <= 1000,
            "行ごとの出力を短くしてください。",
          );
          budget -= String(value).length;
          check(budget > 0, "入力を減らしてください。");
          return value;
        });
      }
      const parts = args.map((s) => calc(s, item)),
        [a, b, c] = parts;
      const A = () => num(a),
        B = () => num(b);
      const result = (() => {
        switch (op) {
          case "cat":
            return parts.join("");
          case "add":
            return A() + B();
          case "sub":
            return A() - B();
          case "mul":
            return A() * B();
          case "mod":
          case "div":
            check(B() !== 0, "0で割ることはできません。");
            return op === "div" ? A() / B() : A() % B();
          case "min":
          case "max":
            return Math[op](A(), B());
          case "round":
          case "ceil":
          case "floor":
          case "abs":
            return Math[op](A());
          case "eq":
            return a === b;
          case "lt":
            return A() < B();
          case "lte":
            return A() <= B();
          case "gt":
            return A() > B();
          case "gte":
            return A() >= B();
          case "and":
            return Boolean(a && b);
          case "or":
            return Boolean(a || b);
          case "not":
            return !a;
          case "num":
            return A();
          case "len":
            return Array.isArray(a) ? a.length : [...String(a)].length;
          case "lower":
            return String(a).toLowerCase();
          case "contains":
            return Array.isArray(a) ? a.includes(b) : String(a).includes(b);
          case "split":
            return String(a)
              .split(String(b))
              .map((s) => s.trim());
          case "lines":
            return String(a)
              .split(/\r?\n/)
              .map((s) => s.trim())
              .filter(Boolean);
          case "unique":
            return [...new Set(array(a))];
          case "sort":
            return [...array(a)].sort((x, y) =>
              String(x).localeCompare(String(y), "ja", { numeric: true }),
            );
          case "join":
            check(array(a).length * String(b).length <= 12000);
            return a.join(String(b));
          case "at":
            return array(a).at(B()) ?? "";
          case "cut":
            return [...String(a)].slice(B(), num(c)).join("");
          case "replace":
            check(String(a).length * (String(c).length + 1) < 50000);
            return String(a).split(String(b)).join(String(c));
          case "sum":
            return array(a).reduce((n, v) => n + num(v), 0);
          case "days":
            return (date(b) - date(a)) / 86400000;
          case "shift":
            check(Math.abs(B()) <= 36500);
            return new Date(date(a) + Math.round(B()) * 86400000)
              .toISOString()
              .slice(0, 10);
          case "minutes":
            check(/^([01]\d|2[0-3]):[0-5]\d$/.test(a));
            return +a.slice(0, 2) * 60 + +a.slice(3);
          case "clock": {
            const t = ((Math.round(A()) % 1440) + 1440) % 1440;
            return [Math.floor(t / 60), t % 60]
              .map((v) => String(v).padStart(2, "0"))
              .join(":");
          }
          default:
            throw Error("未対応の処理です。");
        }
      })();
      if (typeof result === "number") num(result);
      check(
        String(result).length <= 12000,
        "結果が長すぎます。入力を減らしてください。",
      );
      return result;
    }
    const bars = [],
      metrics = [],
      rows = [],
      lines = [];
    for (const [name, expr, unit] of spec.outputs) {
      const v = calc(expr);
      check(
        typeof v === "number" || (typeof v === "string" && v.trim()),
        "結果が空です。入力を確認してください。",
      );
      const display = (typeof v === "number" ? Number(v.toFixed(4)) : v) + unit;
      lines.push(name + "　" + display);
      rows.push([name, display, typeof v === "number"]);
      if (typeof v === "number") metrics.push([name, display]);
    }
    return { text: lines.join("\n"), metrics, rows, bars };
  }
  Object.assign(api, { run, inspect });
})(typeof module === "undefined" ? (window.ToolProgram = {}) : module.exports);
