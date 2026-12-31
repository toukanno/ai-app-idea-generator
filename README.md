<div align="center">

<img src=".github/images/library.png" alt="AI App Ideas の特集と検索できるアイデア一覧" width="820">

# AI App Ideas

**アプリの種を探して、最初の試作品を考える。**

[サイトを開く](https://toukanno.github.io/ai-app-idea-generator/)　•　[試作プランの例](https://toukanno.github.io/ai-app-idea-generator/ideas/2026-03-24.html)　•　[RSSを購読](https://toukanno.github.io/ai-app-idea-generator/feed.xml)　•　[運用ガイド](guides/operations.md)

[![Site checks](https://github.com/toukanno/ai-app-idea-generator/actions/workflows/verify.yml/badge.svg)](https://github.com/toukanno/ai-app-idea-generator/actions/workflows/verify.yml)
[![Daily ideas](https://github.com/toukanno/ai-app-idea-generator/actions/workflows/ai-app-generator.yml/badge.svg)](https://github.com/toukanno/ai-app-idea-generator/actions/workflows/ai-app-generator.yml)

</div>

## まず1案、試してみる

たとえば「睡眠」で検索すると、寝る時間を振り返る **DreamWeaver** が見つかります。試作プランでは、最初に実装する範囲を就寝時刻と翌朝の気分のグラフに絞り、5人で7日間試す手順を提案しています。

1. **探す**　「/」キーで本文検索に移動。複数の言葉をスペースで区切ると、すべてを含む企画が残ります。カテゴリでも絞れます。
2. **比べる**　しおりで候補を集め、保存済みの一覧をリスト表示に切り替えて比較できます。選択は同じブラウザに保存されます。
3. **試す**　詳細ページで、対象者・最小機能・検証方法を確認。企画書をMarkdownで保存するか、開発プロンプトをコピーして使えます。

[![DreamWeaver の本文と試作プラン](.github/images/brief.png)](https://toukanno.github.io/ai-app-idea-generator/ideas/2026-03-24.html)

掲載内容はAIが提案した企画です。効果や需要、収益性は仮説として扱い、実装前に検証してください。

## ローカルで動かす

Node.js 22 と npm を使用します。既存記事の閲覧・ビルドにAPIキーは不要です。

```sh
git clone https://github.com/toukanno/ai-app-idea-generator.git
cd ai-app-idea-generator
npm ci --ignore-scripts
npm run build
```

[docs/index.html](docs/index.html) をブラウザで開きます。Chrome がある環境では `npm run check` でサイトを再生成し、ブラウザテストと記事の検査を実行できます。テストで実際のnote投稿やAI生成は行いません。

## コードの見取り図

| やりたいこと | 編集先 |
| --- | --- |
| 記事を書く | [ideas](ideas) に日付名のMarkdownを追加 |
| 生成内容を変える | [生成プロンプト](scripts/generate_idea.js) と [記事の検査](scripts/quality.js) |
| 詳細ページや試作プランを調整する | [ページ生成](scripts/build_site.js) と [試作プラン](scripts/plans.js) |
| 検索・保存・配色を変える | [JavaScript](docs/app.js) と [CSS](docs/style.css) |
| 新着を別のサービスで読む | [RSS](docs/feed.xml) と [サイトマップ](docs/sitemap.xml) |
| 似た既存サービスを書く | [調べた結果](scripts/similar.json) に日付ごとに追加。公式の説明を確認したものだけ |
| 配信状況を調べる | [GitHub Actions](https://github.com/toukanno/ai-app-idea-generator/actions) と [運用ガイド](guides/operations.md) |

GitHub Pages は main の docs/ を公開します。記事や生成処理を変更したら、再生成したファイルもコミットしてください。アイコンには [Lucide](docs/lucide-license.txt) を使っています。

## 記事から使えるミニツール

[買い忘れ防止リスト](https://toukanno.github.io/ai-app-idea-generator/ideas/2026-03-16.html#tool) と [復習スケジュール](https://toukanno.github.io/ai-app-idea-generator/ideas/2026-03-17.html#tool) で「記入例を試す」を押すと、入力と結果を見比べられます。自分の内容に書き換え、結果をコピーできます。

新規記事ごとに、入力欄、入力範囲、計算・文字列処理、条件分岐、出力、2つの検算例をまとめて設計します。ブラウザで両方の結果と入力変更をテストし、既出の処理との重複や検算の不一致があれば再生成します。検査に通らない日は公開を見送ります。

[ツール一覧](https://toukanno.github.io/ai-app-idea-generator/index.html#lab) の「すべて見る」から、公開中の各記事に対応するツールを開けます。履歴は保存を選んだブラウザにだけ残り、別端末とは同期されません。「つづきメモ」は下書きも自動保存します。ほかのツールの書きかけは、タブを閉じるまで再読み込みしても残ります。端末のデータを消す前に必要な結果をテキスト保存してください。

既存記事の専用ツールは [入力定義](scripts/archive.js) と [計算処理](docs/archive.js)、解説は [使い方と判断例](scripts/readers.js) にあります。[履歴と書き出し](docs/studio.js) は日次生成分を含む全ツールに共通です。

## 1,000件の課題から毎日1件

[課題一覧](queue/issues.json) と [記事への割当](queue/assignments.json) は別々に管理します。2026年12月27日から20分野を巡回します。投稿できなかった場合はその課題から再開します。公開先のリンク確認まで終えたら翌日に次へ進みます。[手順と障害対応](guides/operations.md) を参照してください。
