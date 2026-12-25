const i = require("./icons.json");
const items = {
  memo: [
    "中断した作業の続きを3行で整理",
    "M6 4h12v16H4V4h2M8 2v4m6-4v4M8 10h6m-6 4h3m3 3 6-6 2 2-6 6-3 1z",
  ],
  timeline: [
    "開始時刻と所要時間から時間割を作成",
    "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6v6l4 2",
  ],
  difference: [
    "必要な食材と在庫から買うものを抽出",
    "M2 3h3l3 13h11l3-9H6m4 13a1 1 0 1 1-2 0 1 1 0 0 1 2 0m10 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0M11 11l2 2 4-4",
  ],
  split: [
    "合計を重みに応じて配分",
    "M10 3a9 9 0 1 0 11 11H10V3Zm4 0v7h7a8 8 0 0 0-7-7z",
  ],
  priority: ["効果と手間を比べて順番を決定", "M4 20V10m8 10V4m8 16v-6"],
  checklist: [
    "完了した項目と残りの作業を確認",
    "M3 6l2 2 4-5M3 16l2 2 4-5M12 6h9m-9 10h9",
  ],
};
module.exports = function home(entries, esc) {
  const tools = entries.filter((e) => e.tool);
  const tiles = tools
    .map((e) => {
      const { kind, title, labels = [] } = e.tool;
      const [message, icon] =
        kind === "custom"
          ? [e.tool.help.split("。")[0], "M3 5h18v14H3zM3 10h18M8 10v9m4-4h5"]
          : items[kind] || [
              {
                sleepLog: "最大7回の就寝・起床時刻をグラフ化",
                habit: "達成率と連続日数を7日間で集計",
                mood: "朝・昼・夜の気分をグラフで比較",
                field: "観察記録と次に見たい特徴を整理",
                meal: "在庫と調理時間で12品から検索",
                recipe: "人数で分量を換算してレシピを保存",
                mix: "2つの工夫から3通りの試作案を作成",
                skills: "必須と歓迎に分けてスキルを比較",
              }[kind],
              e.tool.icon,
            ];
      const desc =
        e.id === "2026-03-16" || e.id === "2026-03-17" || kind === "memo"
          ? message
          : kind === "difference"
            ? labels.join("と") + "の差を抽出"
            : kind === "timeline"
              ? labels[1] + "から時間割を作成"
              : message;
      return `<a class="tile ${kind}" data-id="${e.id}" href="${e.href}#${kind === "memo" ? "memo" : "tool"}"><span class="glyph"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icon}"/></svg></span><div><h3>${esc(title)}</h3><p>${esc(desc)}</p></div>${i.ArrowUpRight}</a>`;
    })
    .join("");
  return `<div class="mast"><div class="pitch"><div class="eyebrow">AI APP IDEAS &nbsp; / &nbsp; LAB</div><h1>アイデアを、<br><em>使えるかたちに。</em></h1><p>AIが考えたアプリの企画と、今すぐ試せるミニツール。<br>日々の小さな不便から、次に作るものを見つけよう。</p><div class="jump"><a href="#lab">ツールを使う ${i.ArrowRight}</a><a href="#ideas">アイデアを探す ${i.LayoutGrid}</a></div></div><img src="art/stack.svg" width="620" height="440" alt=""></div>
<section id="lab"><div class="labtitle"><h2>すぐに使えるツール</h2><span>登録不要・無料</span><button id="expand" hidden></button></div><div class="shelf">${tiles}</div></section>`;
};
