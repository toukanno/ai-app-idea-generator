const axios = require("axios");
const fs = require("fs");

const key = process.env.OPENROUTER_API_KEY;
const models = (process.env.MODEL || "openrouter/free")
  .split(",")
  .map((s) => s.trim());

const SITE_URL = "https://toukanno.github.io/ai-app-idea-generator";
const MAX_RETRIES = 2;
const RETRY_DELAY_MS = 10000;

const { publishable, titleOf, uniqueIdea } = require("./quality");
const IDEA_PROMPT = `日本語で新しいAIアプリのアイデアを1つ提案してください。具体的な日常の悩みを解決する、独自性のある案にしてください。以下のMarkdownのみを出力。コードフェンス不要。
# 短いアプリ名のみ
## 概要
誰の何をどう解決するか、自然な日本語で90字以内。
## 主な機能
- **機能名**: 使い方の具体例（この形式で3〜5項目）
## 想定ユーザー
具体的な利用者像
## 収益化のアイデア
料金と価値の仮説
## 最初に作る機能
最初の試作品でユーザーが行う一つの操作と結果を80字以内で。
## 最初の検証
小規模な実験の手順と成功の指標`;

const NOTE_PROMPT = `あなたは日本語のブログライターです。以下のAIアプリ案をもとに、noteに投稿するブログ記事を書いてください。

必ず以下の構成で出力してください:

# （アプリ名だけ。記号や装飾なし）

（利用者の日常の悩みを具体的な場面で示す導入文を2〜3文で書く）

## 概要

（アプリの概要を2〜3文で）

## 主な機能

- （機能を3〜5個、箇条書きで）

## 想定ユーザー

（誰向けかを1〜2文で）

## 収益化のアイデア

（マネタイズ方法を1〜2文で）

## まとめ

（読者への呼びかけで締める。1〜2文で）

ルール:
- 開発前の企画として仮定形で書く。実在、提供中、効果や実績を断定しない。
- 利用例を具体的にし、ダウンロードへの誘導、URL、HTML、個人情報を入れない。
- 機能の箇条書きは行頭を「- 」にする。
- すべて日本語で書くこと（英語・中国語・韓国語を混ぜない）
- 各見出しの後に必ず空行を入れること
- 「---」は出力しないこと
- 硬すぎず、読みやすい文体にすること
- 余計な挨拶や署名は末尾に付けないこと

以下がアプリ案です:

`;

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function callApi(model, prompt) {
  const res = await axios.post(
    "https://openrouter.ai/api/v1/chat/completions",
    {
      model: model,
      messages: [{ role: "user", content: prompt }],
    },
    {
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      timeout: 240000,
    },
  );
  return res.data?.choices?.[0]?.message?.content;
}

async function generateWithRetry(prompt, label, accept = () => true) {
  let content = null;

  for (const model of models) {
    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
      console.log(`[${label}] モデル: ${model} 試行 ${attempt}/${MAX_RETRIES}`);
      try {
        content = (await callApi(model, prompt))
          ?.trim()
          .replace(/^```(?:markdown|md)?\s*\n/i, "")
          .replace(/\n```$/, "");
        if (content && publishable(content.trim()) && accept(content))
          return content.trim();
        content = null;
        console.error(`[${label}] 記事の形式または内容が不正。リトライ...`);
      } catch (err) {
        content = null;
        if (err.response) {
          const status = err.response.status;
          console.error(`[${label}] API Error (HTTP ${status})`);
          if (status === 401) {
            console.error("→ APIキーが無効です。");
            process.exit(1);
          } else if ([400, 403, 404, 410].includes(status)) {
            break;
          } else if (status === 402) {
            console.error("→ クレジット不足。次のモデルへ...");
            break;
          } else if (status === 429) {
            if (attempt === MAX_RETRIES || model !== "openrouter/free") break;
            console.error(`→ レート制限。${RETRY_DELAY_MS / 1000}秒待機...`);
            await sleep(RETRY_DELAY_MS);
            continue;
          }
        } else {
          console.error(`[${label}] リクエストエラー:`, err.message);
        }
        if (attempt < MAX_RETRIES) await sleep(RETRY_DELAY_MS);
      }
    }

    console.error(`[${label}] ${model} で失敗。次のモデルへ...\n`);
  }

  if (!content) {
    console.error(`[${label}] すべてのモデルで生成失敗。`);
  }
  return content;
}

function extractTitle(md) {
  const match = md.match(/^#{1,4}\s+(.+)/m);
  if (match) return match[1].replace(/[#*`]/g, "").trim();
  return "AIアプリ案";
}

function cleanNoteContent(raw) {
  let text = raw.trim();
  // 見出しの後に空行がなければ追加
  text = text.replace(/^(#{1,4}\s+.+)$/gm, "$1\n");
  // 重複する空行を2行まで
  text = text.replace(/\n{3,}/g, "\n\n");
  // AI が末尾に付けがちな --- を除去（footer で付け直す）
  text = text.replace(/\n---[\s\S]*$/m, "").trim();
  return text;
}

function updateNoteIndex(date, title) {
  const indexPath = "note/index.md";
  let content = "";
  if (fs.existsSync(indexPath)) {
    content = fs.readFileSync(indexPath, "utf-8");
  } else {
    content =
      "# note 記事一覧\n\n| 日付 | タイトル | ファイル |\n|---|---|---|\n";
  }
  const row = `| ${date} | ${title} | [note/${date}.md](${date}.md) |`;
  if (!content.includes(date)) {
    content = content.trimEnd() + "\n" + row + "\n";
  }
  fs.writeFileSync(indexPath, content);
}

async function run() {
  if (!key) {
    console.error("ERROR: OPENROUTER_API_KEY is not set");
    console.error("GitHub Secrets に OPENROUTER_API_KEY を設定してください");
    process.exit(1);
  }

  const date = new Date().toLocaleDateString("sv-SE", {
    timeZone: "Asia/Tokyo",
  });
  const pageUrl = `${SITE_URL}/ideas/${date}.html`;

  if (fs.existsSync(`ideas/${date}.md`) && fs.existsSync(`note/${date}.md`)) {
    console.log("本日の記事は作成済みです");
    return;
  }
  const articleFile = `ideas/${date}.md`;
  let ideaContent;
  if (fs.existsSync(articleFile)) {
    ideaContent = fs.readFileSync(articleFile, "utf8");
    if (!publishable(ideaContent)) throw new Error("記事の形式が不正です");
  } else {
    const previous = fs.existsSync("ideas")
      ? fs
          .readdirSync("ideas")
          .filter((f) => /^\d{4}-\d{2}-\d{2}\.md$/.test(f))
          .sort()
          .map((f) => fs.readFileSync("ideas/" + f, "utf8"))
          .filter(publishable)
      : [];
    const avoid = previous.slice(-24).map(titleOf).join("、");
    ideaContent = await generateWithRetry(
      IDEA_PROMPT + "\n既出の案とは異なるテーマを選ぶこと。既出：" + avoid,
      "ideas",
      (text) => uniqueIdea(text, previous),
    );
    if (!ideaContent) process.exit(1);
    fs.mkdirSync("ideas", { recursive: true });
    fs.writeFileSync(articleFile, ideaContent);
  }

  // 2. note 用の記事生成（レート制限回避のため少し待つ）
  console.log("\n15秒待機（レート制限回避）...");
  await sleep(15000);
  console.log("=== note 用記事を生成 ===");
  const notePrompt =
    NOTE_PROMPT +
    ideaContent +
    "\n最初の見出しは必ず「# " +
    titleOf(ideaContent) +
    "」とする。";
  const noteContent = await generateWithRetry(
    notePrompt,
    "note",
    (text) =>
      titleOf(text) === titleOf(ideaContent) &&
      publishable(cleanNoteContent(text)) &&
      !/提供しています|ご用意しています|ダウンロードしてください/.test(text),
  );

  if (noteContent) {
    const cleaned = cleanNoteContent(noteContent);
    const footer = `\n\n---\n\n詳細版はこちら:\n${pageUrl}\n`;
    fs.mkdirSync("note", { recursive: true });
    fs.writeFileSync(`note/${date}.md`, cleaned + footer);
    console.log(`保存完了: note/${date}.md`);

    const title = extractTitle(cleaned);
    updateNoteIndex(date, title);
    console.log(`一覧更新: note/index.md`);
  } else {
    console.error("note 用記事の生成に失敗しました（ideas 用は保存済み）");
  }
}

run();
