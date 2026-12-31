((api) => {
  const dishes = [
    [
      "トマトと卵の炒め物",
      8,
      "トマト 卵",
      "トマトを炒め、溶き卵を加えて火を通す。",
    ],
    [
      "玉ねぎチャーハン",
      12,
      "ご飯 卵 玉ねぎ",
      "刻んだ玉ねぎと卵を炒め、ご飯をほぐしながら加える。",
    ],
    [
      "豆腐の卵とじ",
      10,
      "豆腐 卵 玉ねぎ",
      "薄切りの玉ねぎと豆腐をだしで煮て、卵でとじる。",
    ],
    [
      "豆腐サラダ",
      5,
      "豆腐 トマト きゅうり",
      "食べやすく切り、好みのドレッシングであえる。",
    ],
    [
      "じゃがいものバター焼き",
      15,
      "じゃがいも バター",
      "薄切りにしてバターで両面を焼く。",
    ],
    [
      "キャベツとツナのパスタ",
      15,
      "パスタ キャベツ ツナ",
      "ゆでたパスタとキャベツをツナであえる。",
    ],
    [
      "きのこの炊き込み風ご飯",
      10,
      "ご飯 しめじ 油揚げ",
      "具を甘辛く煮て、温かいご飯に混ぜる。",
    ],
    ["納豆ご飯", 3, "ご飯 納豆", "納豆をよく混ぜ、ご飯にのせる。"],
    [
      "ポテトサラダ",
      25,
      "じゃがいも きゅうり にんじん",
      "ゆでた根菜をつぶし、きゅうりを加えて味を整える。",
    ],
    [
      "もやしのナムル",
      8,
      "もやし ごま",
      "ゆでたもやしの水気を切り、ごまとごま油であえる。",
    ],
    [
      "バナナトースト",
      7,
      "食パン バナナ",
      "薄切りにしたバナナをのせてトーストする。",
    ],
    [
      "ツナサンド",
      6,
      "食パン ツナ きゅうり",
      "ツナと薄切りのきゅうりをパンにはさむ。",
    ],
  ];
  // Everyday spellings of the ingredients above.
  const alias = Object.fromEntries(
    [
      ["卵", "たまご 玉子 タマゴ 鶏卵"],
      ["玉ねぎ", "たまねぎ 玉葱 タマネギ 玉ネギ"],
      ["ご飯", "ごはん 米 お米 白米 ライス"],
      ["豆腐", "とうふ 絹豆腐 木綿豆腐 トウフ"],
      ["トマト", "とまと ミニトマト プチトマト"],
      ["きゅうり", "キュウリ 胡瓜"],
      ["じゃがいも", "ジャガイモ じゃが芋 馬鈴薯"],
      ["にんじん", "ニンジン 人参"],
      ["キャベツ", "きゃべつ"],
      ["ツナ", "ツナ缶 シーチキン"],
      ["しめじ", "シメジ きのこ キノコ"],
      ["油揚げ", "あぶらあげ 油あげ お揚げ"],
      ["納豆", "なっとう"],
      ["もやし", "モヤシ"],
      ["ごま", "ゴマ 胡麻 いりごま"],
      ["食パン", "パン"],
      ["バナナ", "ばなな"],
      ["パスタ", "スパゲッティ スパゲティ"],
    ].flatMap(([name, s]) => s.split(" ").map((x) => [x, name])),
  );
  const need = (s, msg = "未入力の項目があります。") => {
    if (!s) throw Error(msg);
  };
  const words = (s) => [
    ...new Set(
      s
        .split(/[、,，\n]/)
        .map((x) => x.trim())
        .filter(Boolean),
    ),
  ];
  const duration = (n) => Math.floor(n / 60) + "時間" + (n % 60) + "分";
  const week = () =>
    Array.from({ length: 7 }, (_, i) => {
      let d = new Date();
      d.setDate(d.getDate() - 6 + i);
      return d.toLocaleDateString("sv-SE");
    });
  function run(kind, raw) {
    const [a, b, c, d, e] = raw.map((v) => v.normalize("NFKC").trim());
    let lines = [],
      bars = [],
      summary = "";
    if (kind === "habit") {
      need(a && b, "きっかけと続けたいことを入力してください。");
      const dates = week(),
        done = words(c).filter((x) => dates.includes(x)),
        old = words(c).filter((x) => !dates.includes(x));
      let streak = 0;
      dates.reverse();
      // Today still counts as open: an unticked today does not break the streak.
      const open = !done.includes(dates[0]);
      for (const x of open ? dates.slice(1) : dates) {
        if (done.includes(x)) streak++;
        else break;
      }
      summary = done.length + " / 7 日達成";
      lines = [
        a + " → " + b,
        old.length ? "過去の記録　" + old.join("、") : "",
        (open ? "昨日" : "今日") + "までの連続記録　" + streak + "日",
        "実行日　" +
          (done
            .sort()
            .map((x) => x.slice(5))
            .join("、") || "なし"),
      ];
      bars = [
        ["達成率", done.length / 7, Math.round((100 * done.length) / 7) + "%"],
      ];
    } else if (kind === "skills") {
      const skills = (s) => [
          ...new Map(words(s).map((x) => [x.toLowerCase(), x])).values(),
        ],
        have = skills(c).map((x) => x.toLowerCase()),
        must = skills(a),
        opt = skills(b).filter(
          (x) => !must.some((y) => y.toLowerCase() === x.toLowerCase()),
        );
      need(
        must.length && have.length,
        "必須スキルと自分のスキルを入力してください。",
      );
      for (const [name, items] of [
        ["必須", must],
        ["歓迎", opt],
      ]) {
        if (!items.length) continue;
        const match = (x) => have.includes(x.toLowerCase()),
          hits = items.filter(match);
        bars.push([
          name,
          hits.length / items.length,
          hits.length + " / " + items.length,
        ]);
        lines.push(
          name + "で一致　" + (hits.join("、") || "なし"),
          name +
            "で未一致　" +
            (items.filter((x) => !match(x)).join("、") || "なし"),
        );
      }
      summary = "必須スキル " + bars[0][2] + " 一致";
      lines.push(
        "表記が同じ項目を比較しています。経験年数や習熟度は含みません。",
      );
    } else if (kind === "meal") {
      const pantry = words(a).map((x) => alias[x] || x),
        limit = parseInt(b) || Infinity;
      need(pantry.length, "食材名を入力してください。");
      const ranked = dishes
        .filter((r) => r[1] <= limit)
        .map(([name, time, s, how]) => {
          const all = s.split(" "),
            missing = all.filter((x) => !pantry.includes(x));
          return { name, time, all, missing, how };
        })
        .filter((r) => r.all.length > r.missing.length)
        .sort((x, y) => x.missing.length - y.missing.length || x.time - y.time);
      summary =
        "材料が揃う献立 " +
        ranked.filter((r) => !r.missing.length).length +
        "件";
      lines = ranked.map(
        (r) =>
          r.name +
          "　約" +
          r.time +
          "分\n" +
          (r.missing.length
            ? "不足　" + r.missing.join("、")
            : "材料　" + r.all.join("、")) +
          "\n" +
          r.how +
          "\n",
      );
      if (!ranked.length)
        lines = [
          "一致する献立がありません。時間を広げるか、次の食材を試してください。",
          [
            ...new Set(
              dishes
                .filter((r) => r[1] <= limit)
                .flatMap((r) => r[2].split(" ")),
            ),
          ].join("、"),
        ];
    } else if (kind === "mix") {
      need(
        a && b && c && d,
        "場面と2つの工夫、比較したい指標を入力してください。",
      );
      need(b !== c, "違う工夫を2つ入力してください。");
      summary = "比較する試作案　3通り";
      lines = [
        "課題　" + a,
        "A　" + b,
        "B　" + c,
        "C　" + b + " → " + c,
        "同じ条件で今のやり方と各案を比べる。",
        "記録する項目　" + d,
        "現状 ____　A ____　B ____　C ____",
        "次に残す工夫と理由　____",
      ];
    } else if (kind === "recipe") {
      need(a && d, "料理名と材料を入力してください。");
      need(
        [b, c].every((n) => /^\d+$/.test(n) && +n > 0 && +n <= 100),
        "人数は1〜100の整数で入力してください。",
      );
      summary = a + "　" + c + "人分";
      lines = d
        .split("\n")
        .filter((r) => r.trim())
        .map((r, i) => {
          const [food, amount, u, ...rest] = r
            .split(/[,、]/)
            .map((x) => x.trim());
          // "塩,少々" has no quantity to convert, so it is kept as written.
          if (food && amount && !u && !rest.length && !/\d/.test(amount))
            return food + "　" + amount;
          const half = amount?.match(/^(\d+)[/⁄](\d+)$/),
            n = half && +half[2] ? String(half[1] / half[2]) : amount;
          need(
            food &&
              u &&
              !rest.length &&
              /^\d+(\.\d+)?$/.test(n) &&
              +n > 0 &&
              +n <= 100000,
            i +
              1 +
              "行目を「材料名,数量,単位」で入力してください。数量は正の数で10万まで、少々などは「塩,少々」と書けます。",
          );
          const value = (+n * c) / b;
          return (
            food +
            "　" +
            (value < 0.01 ? "0.01未満" : +value.toFixed(2)) +
            " " +
            u
          );
        });
      if (e) lines.push("メモ　" + e);
    } else if (kind === "field") {
      need(a && b && c, "環境と特徴を記録してください。");
      summary = d || "名前未確認の" + a;
      lines = [
        a + " ／ " + b,
        "観察　" + c,
        "次の観察ポイント",
        ...{
          植物: ["葉の縁と並び方", "花びらの枚数と色", "茎の形"],
          鳥: ["くちばしの形", "翼の模様", "鳴き声の間隔"],
          昆虫: ["触角の長さ", "羽の模様", "脚の色"],
          その他: ["大きさ", "模様", "動き方"],
        }[a].map((x) => "□ " + x),
      ];
    } else if (kind === "sleepLog") {
      const rows = a.split("\n").filter((r) => r.trim());
      need(rows.length && rows.length <= 7, "1〜7行で入力してください。");
      const totals = rows.map((row, i) => {
        const pair = row.trim().split(/[\s,、]+/);
        need(
          pair.length === 2 &&
            pair.every((x) => /^([01]?\d|2[0-3]):[0-5]\d$/.test(x)),
          i + 1 + "行目を「23:30 07:00」の形式にしてください。",
        );
        const [start, end] = pair.map((x) => {
          let [h, m] = x.split(":");
          return h * 60 + +m;
        });
        need(start !== end, "就寝と起床を別の時刻にしてください。");
        const mins = (end - start + 1440) % 1440;
        bars.push([pair[0] + " → " + pair[1], mins / 1440, duration(mins)]);
        return mins;
      });
      summary =
        "平均 " +
        duration(Math.round(totals.reduce((x, y) => x + y, 0) / totals.length));
      lines = [
        "最短 " +
          duration(Math.min(...totals)) +
          " ／ 最長 " +
          duration(Math.max(...totals)),
        ...bars.map(([x, , y]) => x + "　" + y),
        b,
        "就寝から起床までの差です。途中の覚醒時間は含まれます。",
      ];
    } else if (kind === "mood") {
      const notes = [a, b, c]
        .map((s, i) => [["朝", "昼", "夜"][i], Number(s)])
        .filter((r) => r[1]);
      need(notes.length, "気分を1つ以上選んでください。1は低め、5は高めです。");
      bars = notes.map(([x, n]) => [x, n / 5, n + " / 5"]);
      const diff = notes.at(-1)[1] - notes[0][1];
      summary =
        notes.length === 1
          ? "気分の記録"
          : notes[0][0] +
            " → " +
            notes.at(-1)[0] +
            "　" +
            (diff > 0 ? "+" : "") +
            diff;
      lines = [
        notes.map(([x, n]) => x + " " + n).join("　"),
        d,
        "次にも覚えておきたいことは？",
      ];
    } else throw Error("未対応の形式です");
    return { bars, text: [summary, ...lines.filter(Boolean)].join("\n") };
  }
  Object.assign(api, { run, week });
})(typeof module === "undefined" ? (window.ArchiveTools = {}) : module.exports);
