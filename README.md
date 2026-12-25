# AI App Ideas - AIアプリ起業アイデアブログ

OpenRouter の無料モデルを使い、毎日1件のアプリアイデアを自動生成して **GitHub Pages で公開** するシステムです。

**サイト URL**: https://toukanno.github.io/ai-app-idea-generator/

既定では `openrouter/free` で無料モデルを選びます。

## 仕組み

```
GitHub Actions (毎日 UTC 0:00 / JST 9:00)
  ↓
OpenRouter API でアプリ案を生成
  ↓
ideas/YYYY-MM-DD.md に Markdown 保存
  ↓
build_site.js で HTML 化 → docs/
  ↓
自動 commit & push
  ↓
GitHub Pages で公開
```

## セットアップ手順

### 1. リポジトリを用意

```bash
git clone https://github.com/toukanno/ai-app-idea-generator.git
cd ai-app-idea-generator
npm install
```

### 2. GitHub Secrets を設定

1. GitHub リポジトリの **Settings** → **Secrets and variables** → **Actions** を開く
2. **New repository secret** をクリック
3. 以下を入力して **Add secret**:
   - **Name**: `OPENROUTER_API_KEY`
   - **Value**: OpenRouter の API キー（`sk-or-v1-...` 形式）

> API キーは https://openrouter.ai/keys で無料で発行できます。

### 3. GitHub Pages を有効化

1. リポジトリの **Settings** → **Pages** を開く
2. **Source** で **Deploy from a branch** を選択
3. **Branch** で `main`、フォルダで `/docs` を選択
4. **Save** をクリック
5. 数分後に https://toukanno.github.io/ai-app-idea-generator/ でサイトが公開される

### 4. 動作確認（手動実行）

1. リポジトリの **Actions** タブを開く
2. **Daily AI App Idea Generator** を選択
3. **Run workflow** → **Run workflow** をクリック
4. 完了後、以下が生成されれば成功:
   - `ideas/YYYY-MM-DD.md` — 技術仕様寄りのアプリ案
   - `note/YYYY-MM-DD.md` — note 投稿用のブログ記事
   - `docs/ideas/YYYY-MM-DD.html` — GitHub Pages の記事ページ

### 5. 自動実行

設定不要です。毎日 UTC 0:00（JST 9:00）に自動実行されます。

## ローカル実行

```bash
# アイデア生成
OPENROUTER_API_KEY="sk-or-v1-xxxxxxxx" node scripts/generate_idea.js

# サイトビルド（ideas/ → docs/）
node scripts/build_site.js
```

Windows PowerShell の場合:

```powershell
$env:OPENROUTER_API_KEY="sk-or-v1-xxxxxxxx"
node scripts/generate_idea.js
node scripts/build_site.js
```

## ファイル構成

```
├── .github/workflows/ai-app-generator.yml  # GitHub Actions ワークフロー
├── scripts/
│   ├── generate_idea.js                     # アプリ案生成（axios + OpenRouter）
│   └── build_site.js                        # Markdown → HTML + index.html 生成
├── docs/                                    # GitHub Pages 公開ディレクトリ
│   ├── index.html                           # アイデア一覧（全件）
│   └── ideas/YYYY-MM-DD.html               # 各アイデアの記事ページ
├── ideas/                                   # 生成されたアプリ案（Markdown）
│   └── YYYY-MM-DD.md
├── note/                                    # note 投稿用 Markdown
│   ├── index.md                             # 生成済み記事の一覧
│   └── YYYY-MM-DD.md                       # note に貼り付ける用の記事
├── package.json
└── README.md
```

## トラブルシューティング

### Actions が失敗する場合

| 症状 | 原因 | 対処 |
|---|---|---|
| `OPENROUTER_API_KEY is not set` | Secret 未設定 | Settings → Secrets で `OPENROUTER_API_KEY` を設定 |
| `API Error (HTTP 401)` | API キーが無効 | OpenRouter でキーを再発行して Secret を更新 |
| `API Error (HTTP 402)` | クレジット不足 | 下記「402 の対処法」を参照 |
| `API Error (HTTP 429)` | レート制限 | 自動リトライ（各モデル最大2回）で回復。それでも失敗なら時間をおいて再実行 |
| `API Error (HTTP 503)` | モデル一時停止 | 時間をおいて再実行 |

### HTTP 402（クレジット不足）の対処法

**対処法A: 無料モデルを使う（推奨・デフォルト）**

workflow の `MODEL` 環境変数に `:free` 付きモデルを指定します（現在のデフォルト設定）:

```yaml
env:
  MODEL: "openrouter/free,google/gemma-4-31b-it:free,google/gemma-4-26b-a4b-it:free"
```

カンマ区切りで複数モデルを指定すると、失敗時に次のモデルへ自動フォールバックします。

**対処法B: クレジットを購入して有料モデルを使う**

1. https://openrouter.ai/settings/credits でクレジットを追加
2. workflow の `MODEL` を `deepseek/deepseek-chat` 等に変更（月 $0.03 以下）

### Actions ログの確認手順

1. **Actions タブ** → 失敗したワークフローを開く
2. **generate** ジョブ → 失敗ステップを展開
3. エラーメッセージを確認して上の表と照合

## note 運用手順

日本時間の9時に記事を生成し、14時15分に未生成分を再試行します。生成済みのサイト記事は再利用します。

note への公開は .github/workflows/note.yml で管理します。通常のログイン画面と投稿画面を利用するため、仕様変更、追加認証、アクセス制限等で停止することがあります。

1. GitHub Actions の Secret に NOTE_PASSWORD を登録します。連携先のSNSのパスワードは使わないでください。ワークフロー変更権限を持つ人を信頼できることを確認してください。
2. Publish daily idea to note を check で実行し、本人確認の成功を確認します。probe はパスワードを使わずフォームまで確認します。
3. 他の投稿処理も同じ日付の予約記録を使うことを確認してからリポジトリ変数 NOTE_ENABLED を true にすると、毎日11時15分と18時15分に当日分の無料記事を確認します。停止するには変数を削除します。
4. note-history ブランチの history/YYYY-MM-DD.json に送信直前の pending と公開確認後の published を記録します。pending の場合は再送せず、note 側の公開状況を確認してください。記録には公開予定URLとタイトルが含まれます。

認証の直前に history/auth.json を checking にして、成功時は ready、失敗時は paused にします。ready 以外では次の定期実行で再ログインしません。復旧時は原因を解消してから check で本人確認し、成功後に note-history ブランチの history/auth.json の status を ready に変更します。

### note 用記事の特徴

- 読者に語りかけるブログ調の文体
- 概要・機能・想定ユーザー・収益化案・まとめ の構成
- 末尾に GitHub Pages の詳細記事 URL を自動付与
- `note/index.md` に生成済み記事の一覧が日付付きで蓄積

### 記事一覧の確認

`note/index.md` を開くと、これまでに生成された全記事の日付・タイトル・ファイルリンクが確認できます。

## 今後の拡張

- **モデル変更**: workflow の `MODEL` 環境変数を書き換えるだけ
- **プロンプト改良**: `generate_idea.js` の `content` を編集してジャンル指定や制約を追加
- **通知連携**: workflow に Slack / Discord 通知ステップを追加
- **RSS フィード**: `build_site.js` に RSS 生成を追加

## サイトの編集

記事の原稿は ideas/ にあります。変更後は node scripts/build_site.js を実行し、生成した docs/ もコミットします。見出し、概要、機能の箇条書きが不足する記事は scripts/quality.js で除外します。特集の選定とカテゴリ判定は scripts/build_site.js で調整できます。

検索と絞り込みは docs/app.js、配色とレイアウトは docs/style.css、イラストは docs/art/ で管理します。保存と配色はブラウザの localStorage に記録されます。アイコンは Lucide を使用しています（docs/lucide-license.txt）。
