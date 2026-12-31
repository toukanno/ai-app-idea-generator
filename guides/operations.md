# AI App Ideas の運用

## 更新のタイミング

すべて日本時間の予定時刻です。GitHub Actions の混雑によって遅れる場合があります。

| 時刻 | 処理 | 結果の確認 |
| --- | --- | --- |
| 09:00 / 14:15 | サイト記事を1日1件追加（note原稿も同時に作成）。14:15は朝に失敗した日の再試行で、その日の記事があれば追加しない | [生成履歴](https://github.com/toukanno/ai-app-idea-generator/actions/workflows/ai-app-generator.yml) |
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

## 毎日の追加を止める、減らす

サイトへの追加はnoteの状態に関係なく進みます。止めるときは [生成履歴](https://github.com/toukanno/ai-app-idea-generator/actions/workflows/ai-app-generator.yml) の右上の「…」から Disable workflow を選びます。公開済みのページは残り、Enable workflow で続きから再開します。週1回に減らす場合は [workflow](../.github/workflows/ai-app-generator.yml) の cron の末尾を `* * 1`（月曜）に変えます。

使うのは無料モデルだけです。MODEL に無料以外を書くと生成を始めずに止まります。文字化け、日本語以外の混入、原稿の検査、ツールの検算、ブラウザテストのどれかに通らない日は、何も公開しません。「似た既存サービス」は人が確認して scripts/similar.json に書いた記事だけに表示します。

## 生成が止まった場合

1. [生成履歴](https://github.com/toukanno/ai-app-idea-generator/actions/workflows/ai-app-generator.yml)で失敗したステップを特定します。日付は日本時間で扱います。
2. 新しい案は無料モデルに書かせるため、混雑や検査落ちで作れない日があります。その日は何も公開せず、次の回で同じ課題をやり直します。401の場合は Actions の OPENROUTER_API_KEY を確認します。429の場合は無料モデルの混雑が考えられます。時間を置いてから実行してください。使用する候補は [workflow](../.github/workflows/ai-app-generator.yml) の MODEL で指定します。
3. 同日のサイト記事だけがある場合は再実行でnote原稿を補います。両方ある場合、生成処理は何も書き換えません。Pages の公開元は main の /docs です。

## note への公開

通常のログイン画面と投稿画面を利用するため、仕様変更、追加認証、アクセス制限等で停止することがあります。サイト公開とnote投稿は別の処理です。note投稿先はこのリポジトリの運用者に固定してあり、フォーク時は投稿を有効化しないでください。

1. GitHub Actions の Secret に NOTE_PASSWORD を登録します。連携先のSNSのパスワードは使わないでください。ワークフロー変更権限を持つ人を信頼できることを確認してください。
2. Publish daily idea to note を check で実行し、本人確認の成功を確認します。probe はパスワードを使わずフォームまで確認します。
3. 他の投稿処理も同じ日付の予約記録を使うことを確認してからリポジトリ変数 NOTE_ENABLED を true にすると、毎日11時15分と18時15分に当日分の無料記事を確認します。停止するには変数を削除します。
4. note-history ブランチの history/YYYY-MM-DD.json に送信直前の pending と公開確認後の published を記録します。pending の場合は再送せず、note 側の公開状況を確認してください。記録には公開予定URLとタイトルが含まれます。

認証の直前に history/auth.json を checking にして、成功時は ready、失敗時は paused にします。ready 以外では次の定期実行で再ログインしません。復旧時は原因を解消してから check で本人確認し、成功後に note-history ブランチの history/auth.json の status を ready に変更します。

**認証トラブル時**　probe はログインフォームの到達確認だけを行います。check は実際のログインを伴うため、制限中に連続実行しないでください。パスワード、Cookie、認証コードをログ、Issue、原稿に記載しないでください。

## note 原稿の編集チェック

[見本](../note/2026-12-26.md) のように、読者が直面する具体的な場面から始めます。利用例、AIが間違う場面、訂正する方法、読者が持ち帰れる手順や記入例、作業にかかる手間と比較方法を入れます。実体験と仮定の場面を区別し、根拠のない達成率や定型の問いかけは避けます。架空の体験談や効果を実績として書かないでください。

[編集ルール](../scripts/editorial.js) は生成時と公開前の両方で使います。本文720〜2400字、見出し3〜6個、段落数、企画名、禁止表現などを検査します。検査に通らない生成原稿には修正項目を添えて再生成を依頼し、全候補が失敗した場合は公開を見送ります。これらの検査は内容の正確さや独自性を保証するものではありません。

ログイン後の制限表示や認証要求があれば、連続試行せず投稿処理を停止します。記録するのは判定区分とHTTPステータスだけです。ログインの失敗と原稿の検査失敗は別々に扱ってください。

## 記事とミニツールの公開確認

2026-12-27以降は ideas、tools、note の同日分を一緒に生成します。tools/YYYY-MM-DD.json には専用の処理式、入力範囲、比較例、検算値を保存します。scripts/program.js が設定と既出の式との重複を検査し、docs/program.js が許可された演算だけを実行します。生成されたプログラムに外部アクセス権はありません。手動実行で preview を選ぶと翌日分を一時生成し、サイト、原稿、リンクを検査して公開せず終了します。

日次ジョブは公開ページと生成物が異なるときに Pages のビルドを要求し、Chrome で記入例と入力変更を確認します。再確認は node scripts/check_live.js YYYY-MM-DD で行えます。note の末尾には当日の .html#tool を指定します。2026-12-26 の既存リンクは #memo のまま維持します。Macでの代行投稿はクラウド認証停止中のみ実行し、公開先の動作やリンクが確認できないときは投稿を保留します。

## 1,000件の課題の進め方

queue/issues.json の ID を固定し、最初は P0174、その後は20分野を巡回します。queue/assignments.json の日付はサイト記事の日付です。note-history の history/YYYY-MM-DD.json は実際に投稿する日本時間の日付です。同じ記事を翌日扱う場合もリンクの日付は変えません。

- node scripts/queue.js はnoteの状態と次に投稿する記事を表示します。site の中がサイト側の状態で、generate は当日分が未作成、ready は作成済みです。note側の generate は投稿できる記事がまだない状態、publish はサイト記事の投稿待ち、hold は投稿結果の確認待ち、posted は本日投稿済み、wait は開始前、done は全件完了です。
- editions/Pxxxx.json の最上位の issueId と summary の課題文を台帳に合わせ、editions/Pxxxx.md に本文を保存します。公開リポジトリのため原稿は公開前から読めます。事前制作がない場合は同じ課題を生成モデルに渡します。
- 手動の preview は翌日分を履歴に基づいて試作し、保存・配信しません。特定の原稿だけを試す場合は使い捨ての作業コピーで node scripts/queue.js trial Pxxxx、npm run check、node scripts/check_draft.js を実行します。trial の生成物はコミットしません。
- Mac は note の送信直前に node scripts/receipt.js reserve 投稿年月日 課題ID 公開予定URL を実行します。公開画面からツールへのリンクと動作を確認した後にだけ同じ引数で confirm を実行します。pending を自動削除・再送しません。確認後の published、issueId、articleDate、link、linkVerified、本人の公開URLが一致すると進みます。失敗した日をまとめて投稿しません。
- 事前制作する場合は node scripts/queue.js の prepare に従います。サイトの次から4件までで、未割当・未準備の最初の1件です。1,000件が完了したら次の課題を生成しません。
