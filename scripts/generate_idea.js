const axios = require("axios");
const fs = require("fs");

const key = process.env.OPENROUTER_API_KEY;
const models = (process.env.MODEL || "openrouter/free")
  .split(",")
  .map((s) => s.trim());

// This runs every day without anyone watching, so a paid model must never get in.
const paid = models.filter((m) => m !== "openrouter/free" && !/:free$/.test(m));
if (paid.length) throw Error("無料モデル以外は使えません: " + paid.join(", "));

const t = require("./tools");
const MAX_RETRIES = 5;
// Free models can be slow. Stop in time for the site checks that follow.
const giveUp = Date.now() + 28 * 60000;
const RETRY_DELAY_MS = 10000;

const { publishable, titleOf, uniqueIdea } = require("./quality");
const IDEA_PROMPT = `日本語で日常の悩みを解決する独創的なAIアプリの企画と、実際にブラウザで動く専用ツールを設計する。JSONオブジェクトを1個だけ返す。Markdownやコード囲いは不要。
{"name":"アプリ名","summary":"具体的な課題と解決方法を90字以内で","features":["機能名と具体例1","機能名と具体例2","機能名と具体例3"],"target":"想定ユーザー","price":"料金と価値の仮説","experiment":"最初の検証手順と判定指標","tool":{専用ツールのJSON}}
各項目は日本語の自然な文。featuresは3項目以上。toolは次の仕様で作成。`;
const { advice, issues, notePrompt, unsafe } = require("./editorial");
async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function callApi(model, prompt, label) {
  const res = await axios.post(
    "https://openrouter.ai/api/v1/chat/completions",
    {
      model: model,
      ...(label === "ideas"
        ? { response_format: { type: "json_object" } }
        : {}),
      // A tool needs worked-out sums, so let the model think there. An essay does not.
      ...(label === "ideas" ? {} : { reasoning: { enabled: false } }),
      max_tokens: label === "ideas" ? 20000 : 6000,
      messages: [{ role: "user", content: prompt }],
    },
    {
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(200000),
      timeout: 200000,
    },
  );
  if (res.data?.model) console.log("応答", res.data.model);
  return res.data?.choices?.[0]?.message?.content;
}

async function generateWithRetry(
  prompt,
  label,
  accept = () => true,
  promptSource = "",
  required = [],
) {
  let content = null;
  let repairs = 0;
  const originalPrompt = prompt;

  for (const model of models) {
    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
      if (Date.now() > giveUp) {
        console.error(`[${label}] 時間切れ。今日は公開しません`);
        return null;
      }
      console.log(`[${label}] モデル: ${model} 試行 ${attempt}/${MAX_RETRIES}`);
      try {
        content = (await callApi(model, prompt, label))
          ?.trim()
          .replace(/^```(?:markdown|md|json)?\s*\n/i, "")
          .replace(/\n```$/, "");
        if (content && accept(content)) return content.trim();
        if (label === "note" && content) {
          const draft = cleanNoteContent(content);
          const problems = issues(draft, promptSource).map(
            (name) => advice[name] || name,
          );
          const [head, ...rest] = draft.split("\n");
          const banned = (rest.join("\n").match(unsafe) ||
            head.match(/[<>@*]|https?:|www\./i))?.[0];
          if (banned) problems.push("使えない表現「" + banned + "」を消す");
          for (const word of required)
            if (!rest.join("\n").includes(word))
              problems.push("本文に「" + word + "」をそのまま入れる");
          console.log("編集チェック", problems.join(", "));
          prompt =
            originalPrompt +
            "\n前稿は次の点が足りない。すべて直す。\n- " +
            problems.join("\n- ") +
            "\n資料と照らし合わせて以下の前稿を全面的に推敲し、完成稿だけを返す。\n" +
            draft.slice(0, 2800);
        }
        content = null;
        console.error(`[${label}] 記事の形式または内容が不正。リトライ...`);
      } catch (err) {
        if (
          label === "ideas" &&
          content &&
          err.message.startsWith("ツール検査")
        ) {
          // Two failed repairs in a row mean the design itself is off: start over.
          repairs = repairs < 2 ? repairs + 1 : 0;
          prompt = repairs
            ? originalPrompt +
              "\n前稿の改善点：" +
              err.message +
              "。記事と設定を両方完全に書き直す。\n" +
              content.slice(0, 9000)
            : originalPrompt;
          console.log("ツール設計を再試行");
        }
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
            if (attempt >= 3) break;
            console.error(
              `→ レート制限。${(RETRY_DELAY_MS * attempt) / 1000}秒待機...`,
            );
            await sleep(RETRY_DELAY_MS * attempt);
            continue;
          }
        } else {
          console.error(`[${label}] リクエストエラー:`, err.message);
          if (err.code === "ERR_CANCELED" && model !== "openrouter/free") break;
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

function cleanNoteContent(raw) {
  let text = raw.trim();
  // 見出しの後に空行がなければ追加
  text = text.replace(/^(#{1,4}\s+.+)$/gm, "$1\n");
  // 重複する空行を2行まで
  text = text.replace(/\n{3,}/g, "\n\n");
  // 装飾は使わない決まりなので、記号だけを外す
  text = text
    .replace(/^```.*$/gm, "")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/^#{3,4} /gm, "## ");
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
  const date =
    process.env.QUEUE_DATE ||
    new Date(
      Date.now() + (process.env.PREVIEW_ONLY === "yes" ? 86400000 : 0),
    ).toLocaleDateString("sv-SE", {
      timeZone: "Asia/Tokyo",
    });

  if (fs.existsSync(`ideas/${date}.md`) && fs.existsSync(`note/${date}.md`)) {
    t.readTool(date, "tools");
    console.log("本日の記事は作成済みです");
    return;
  }
  const issue = require("./queue").rows.find(
    (r) => r.id === process.env.QUEUE_ID,
  );
  if (!issue)
    throw Error("node scripts/queue.js generate から実行してください");
  const focus =
    "対象課題はこの1件に限定。" +
    JSON.stringify(issue) +
    "。他の題材は禁止。入力・処理・結果を課題に特化し、toolの案を実装する。JSONの最上位にissueIdとして課題IDを記入し、summaryには問題文「" +
    issue.problem +
    "」をそのまま、「〜とき、」のように続く自然な一文に組み込む。";
  const scheduled = "editions/" + issue.id;
  function parseAssigned(raw, fresh) {
    // A model may wrap its answer in a sentence. The id is ours, so it is never its mistake.
    const input = JSON.parse(
      fresh ? raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1) : raw,
    );
    if (fresh) input.issueId = issue.id;
    if (input.issueId !== issue.id || !input.summary?.includes(issue.problem))
      throw Error("summaryに「" + issue.problem + "」を一字も変えずに入れる");
    if (fresh && /^(\s|を?解決)/.test(input.summary.split(issue.problem)[1]))
      throw Error(
        "summaryは「" + issue.problem + "とき、」のように自然な一文にする",
      );
    return t.parse(JSON.stringify(input));
  }
  if (fs.existsSync(scheduled + ".json") !== fs.existsSync(scheduled + ".md"))
    throw Error("事前制作ファイルが不揃いです");
  if (!key && !fs.existsSync(scheduled + ".json"))
    throw Error("OPENROUTER_API_KEY missing");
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
    let pair;
    const { instruction } = t.program;
    const raw = fs.existsSync(scheduled + ".json")
      ? fs.readFileSync(scheduled + ".json", "utf8")
      : await generateWithRetry(
          IDEA_PROMPT +
            "\n既出の案とは異なるテーマを選ぶこと。既出：" +
            avoid +
            "\n" +
            instruction +
            "\n" +
            focus,
          "ideas",
          (text) => {
            try {
              pair = parseAssigned(text, true);
              if (!publishable(pair.idea) || !uniqueIdea(pair.idea, previous))
                throw Error("記事の形式、内容または既出案との重複を確認");
              return true;
            } catch (err) {
              throw Error("ツール検査 " + err.message.slice(0, 200));
            }
          },
        );
    if (!raw) process.exit(1);
    if (!pair) {
      pair = parseAssigned(raw);
      if (!publishable(pair.idea) || !uniqueIdea(pair.idea, previous))
        throw Error("Invalid scheduled idea");
    }
    ideaContent = pair.idea;
    fs.mkdirSync("tools", { recursive: true });
    fs.writeFileSync(
      "tools/" + date + ".json",
      JSON.stringify(pair.spec, null, 2) + "\n",
    );
    fs.mkdirSync("ideas", { recursive: true });
    fs.writeFileSync(articleFile, ideaContent);
  }

  // 2. note 用の記事生成（レート制限回避のため少し待つ）
  console.log("対象", issue.id, issue.problem);
  if (!fs.existsSync(scheduled + ".md")) await sleep(15000);
  console.log("=== note 用記事を生成 ===");
  const spec = t.readTool(date, "tools");
  const details =
    spec.kind === "custom"
      ? t.program.describe(spec)
      : spec.kind === "memo"
        ? ""
        : t.instructions[spec.kind] +
          "\n" +
          JSON.stringify(spec) +
          "\n記入例の実際の結果\n" +
          require("../docs/tool").compute(spec.kind, spec.samples).text;
  const noteContent = fs.existsSync(scheduled + ".md")
    ? fs.readFileSync(scheduled + ".md", "utf8")
    : await generateWithRetry(
        notePrompt(ideaContent) +
          "\n対象読者と課題 " +
          issue.context +
          "「" +
          issue.problem +
          "」。本文で具体的な解決手順と限界を書く。" +
          "\n開発前のAIアプリと、記事付属の無料の手動ツールを区別する。本文に「" +
          spec.title +
          "」の名称を正確に含め、記入例の条件を1つ変えると判断がどう変わるかを説明する。2例の比較結果は次の表記を本文にそのまま含める。「" +
          (spec.test?.slice(1).join("」「") || spec.title) +
          "」。リンクは後で自動追加する。\n" +
          details,
        "note",
        (text) =>
          cleanNoteContent(text)
            .split("\n")
            .slice(1)
            .join("\n")
            .includes(spec.title) &&
          (!spec.test ||
            spec.test
              .slice(1)
              .every((x) =>
                cleanNoteContent(text)
                  .split("\n")
                  .slice(1)
                  .join("\n")
                  .includes(x),
              )) &&
          issues(cleanNoteContent(text), ideaContent).length === 0,
        ideaContent,
        [spec.title, ...(spec.test?.slice(1) || [])],
      );
  if (noteContent) {
    const cleaned = cleanNoteContent(noteContent);
    const footer = `\n\n${t.footer(date, spec)}\n`;
    require("./note").prepare(date, cleaned + footer, ideaContent, spec);
    fs.mkdirSync("note", { recursive: true });
    fs.writeFileSync(`note/${date}.md`, cleaned + footer);
    console.log(`保存完了: note/${date}.md`);

    const title = titleOf(ideaContent);
    updateNoteIndex(date, title);
    console.log(`一覧更新: note/index.md`);
  } else {
    process.exitCode = 1;
    console.error("note 用記事の生成に失敗しました（ideas 用は保存済み）");
  }
}

run();
