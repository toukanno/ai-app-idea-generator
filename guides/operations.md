# AI App Ideas の運用

## 更新のタイミング

すべて日本時間の予定時刻です。GitHub Actions の混雑によって遅れる場合があります。

| 時刻 | 処理 | 結果の確認 |
| --- | --- | --- |
| 09:00 / 14:15 | サイト記事とnote原稿の生成。既存の記事があるときは不足分のみ再試行 | [生成履歴](https://github.com/toukanno/ai-app-idea-generator/actions/workflows/ai-app-generator.yml) |
| 11:15 / 18:15 | 有効化されている場合、当日の記事をnoteに無料公開 | [投稿履歴](https://github.com/toukanno/ai-app-idea-generator/actions/workflows/note.yml) |
| main 更新時・プルリクエスト時 | 記事検査、ブラウザテスト、XML検査、生成物の差分検査 | [テスト結果](https://github.com/toukanno/ai-app-idea-generator/actions/workflows/verify.yml) |

## 記事を追加する

[ideas](../ideas) の YYYY-MM-DD.md に、次の形で保存します。

```markdown
# 忘れ物メモ
## 概要
翌日の予定に合わせて、玄関で必要な持ち物を思い出せるようにするアプリです。
## 主な機能
- 明日の予定を一行で入力
- 必要になりそうな持ち物を提案
- かばんに入れたものをチェック
## 想定ユーザー
曜日ごとに持ち物が変わる学生
## 最初に作る機能
「体育」と入力すると、体操服とタオルのチェックリストができる。
## 最初の検証
5人に1週間試してもらい、手動で追加した持ち物と忘れた持ち物を数える。
```

見出しは1つ、機能は3項目以上必要です。HTMLや外部リンクを含む原稿は除外します。生成時には過去のタイトルや概要と一致する案も除きます。掲載対象外の原稿は一覧、RSS、サイトマップに含めず、元のURLに掲載終了を表示します。

## 生成が止まった場合

1. [生成履歴](https://github.com/toukanno/ai-app-idea-generator/actions/workflows/ai-app-generator.yml)で失敗したステップを特定します。日付は日本時間で扱います。
2. 401の場合は Actions の OPENROUTER_API_KEY を確認します。429の場合は無料モデルの混雑が考えられます。時間を置いてから実行してください。使用する候補は [workflow](../.github/workflows/ai-app-generator.yml) の MODEL で指定します。
3. 同日のサイト記事だけがある場合は再実行でnote原稿を補います。両方ある場合、生成処理は何も書き換えません。Pages の公開元は main の /docs です。

## note への公開

通常のログイン画面と投稿画面を利用するため、仕様変更、追加認証、アクセス制限等で停止することがあります。サイト公開とnote投稿は別の処理です。note投稿先はこのリポジトリの運用者に固定してあり、フォーク時は投稿を有効化しないでください。

1. GitHub Actions の Secret に NOTE_PASSWORD を登録します。連携先のSNSのパスワードは使わないでください。ワークフロー変更権限を持つ人を信頼できることを確認してください。
2. Publish daily idea to note を check で実行し、本人確認の成功を確認します。probe はパスワードを使わずフォームまで確認します。
3. 他の投稿処理も同じ日付の予約記録を使うことを確認してからリポジトリ変数 NOTE_ENABLED を true にすると、毎日11時15分と18時15分に当日分の無料記事を確認します。停止するには変数を削除します。
4. note-history ブランチの history/YYYY-MM-DD.json に送信直前の pending と公開確認後の published を記録します。pending の場合は再送せず、note 側の公開状況を確認してください。記録には公開予定URLとタイトルが含まれます。

認証の直前に history/auth.json を checking にして、成功時は ready、失敗時は paused にします。ready 以外では次の定期実行で再ログインしません。復旧時は原因を解消してから check で本人確認し、成功後に note-history ブランチの history/auth.json の status を ready に変更します。

**認証トラブル時**　probe はログインフォームの到達確認だけを行います。check は実際のログインを伴うため、制限中に連続実行しないでください。パスワード、Cookie、認証コードをログ、Issue、原稿に記載しないでください。
