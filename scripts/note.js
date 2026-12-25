const { chromium } = require("playwright");
const fs = require("node:fs");
const { publishable } = require("./quality");
const author = "sasukele";
const day = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });
let stage = "initialization";
function ensure(ok) {
  if (!ok) throw Error(stage);
}
const role = (p, r, name) => p.getByRole(r, { name, exact: true });
const button = (p, n) => role(p, "button", n);
async function login(p, password) {
  stage = "note login form";
  await p.goto("https://note.com/login", { waitUntil: "domcontentloaded" });
  const user = p
    .getByLabel(/メールアドレス.*note ID/)
    .or(p.locator('input[autocomplete="username"]'))
    .first();
  const pass = p.locator('input[type="password"]');
  await pass.waitFor();
  await user.waitFor();
  ensure(new URL(p.url()).origin === "https://note.com");
  if (!password) {
    console.log("Login form reachable. NOTE_PASSWORD is not configured.");
    return false;
  }
  stage = "authentication (check password or interactive verification)";
  await button(p, "ログイン").waitFor();
  await p.waitForFunction(() =>
    document.querySelector("input[type=password]:enabled"),
  );
  await user.fill(author);
  await pass.fill(password);
  stage = "login button";
  const submit = button(p, "ログイン");
  ensure(
    (await user.inputValue()) === author &&
      (await pass.inputValue()) === password,
  );
  await submit.click();
  stage = "login result";
  try {
    await button(p, "メニュー").waitFor({ timeout: 20000 });
  } catch {
    const body = await p.locator("body").innerText();
    const states = {
      declined:
        /メールアドレス.*パスワード.*(ご確認|間違|正しく)|パスワードが違|ログインに失敗/.test(
          body,
        ),
      verification:
        /確認コード|認証コード|本人確認|パスキー|二段階|2段階|ワンタイム/.test(
          body,
        ),
      challenge:
        /ロボット|不正なアクセス|画像認証|セキュリティチェック|captcha|verify you are human|access denied|人間である/i.test(
          body,
        ),
      blocked: /制限|しばらく|時間をおいて|時間を置いて|試行回数/.test(body),
      error: /エラー|error|失敗/i.test(body),
      signIn: new URL(p.url()).pathname === "/login",
      form: await pass.isVisible(),
      desktop: await role(p, "link", "新規投稿").isVisible(),
      notices: await p.getByRole("alert").count(),
    };
    console.log("Login diagnostics", JSON.stringify(states));
    throw Error(stage);
  }
  stage = "account verification";
  await button(p, "メニュー").click();
  await p
    .locator('a[href="/' + author + '"]')
    .filter({ hasText: "RainbowMD" })
    .waitFor();
  console.log("Verified RainbowMD");
  return true;
}
async function run() {
  const { NOTE_PASSWORD: password, MODE: mode } = process.env;
  const browser = await chromium.launch({
    channel: "chrome",
    env: {
      HOME: process.env.HOME,
      PATH: process.env.PATH,
      LANG: "ja_JP.UTF-8",
    },
  });
  try {
    const p = await browser.newPage({
      locale: "ja-JP",
      timezoneId: "Asia/Tokyo",
    });
    p.setDefaultTimeout(18000);
    if (mode === "probe") {
      await login(p, undefined);
      return;
    }
    if (mode === "check") {
      ensure(await login(p, password));
      return;
    }
    ensure(mode === "publish" && password);
    await publish(p, password);
  } finally {
    await browser.close();
  }
}
if (require.main === module)
  run().catch(() => {
    console.error("Stopped at: " + stage);
    process.exitCode = 1;
  });
const api = "https://api.github.com/repos/toukanno/ai-app-idea-generator";
const branch = "note-history";
async function github(route, method = "GET", body) {
  const r = await fetch(api + route, {
    method,
    headers: {
      Authorization: "Bearer " + process.env.GH_TOKEN,
      "Content-Type": "application/json",
    },
    body: body && JSON.stringify(body),
  });
  if (r.status === 404 && method === "GET") return null;
  ensure(r.ok);
  return r.json();
}
const recordPath = "/contents/history/" + day + ".json";
async function record(info, sha) {
  const result = await github(recordPath, "PUT", {
    branch,
    sha,
    message: "note " + day + " " + info.status,
    content: Buffer.from(JSON.stringify(info, null, 2)).toString("base64"),
  });
  return result.content.sha;
}
function prepare(date, md, idea) {
  const link =
    "https://toukanno.github.io/ai-app-idea-generator/ideas/" + date + ".html";
  const footer = "---\n\n詳細版はこちら:\n" + link;
  ensure(md.trim().endsWith(footer));
  const article = md.trim().slice(0, -footer.length).trim();
  ensure(
    publishable(article) &&
      publishable(idea) &&
      article.startsWith("# ") &&
      article.length < 6500,
  );
  ensure(
    !/https?:|www\.|[<>]|\]\(|[\u202A-\u202E]|提供しています|ご用意しています|ダウンロードしてください/i.test(
      article,
    ),
  );
  const [head, ...lines] = article.split("\n");
  const name = head.slice(2).replaceAll("*", "").trim();
  ensure(name.length >= 2 && !name.includes("アプリ名"));
  const title = "AIアプリ案「" + name + "」｜" + date;
  const html = ["<p>AIが提案した開発前のアプリ企画です。</p>"];
  for (const raw of lines) {
    const line = raw
      .trim()
      .replaceAll("&", "&amp;")
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
    if (!line) continue;
    if (/^##+ /.test(line))
      html.push("<h2>" + line.replace(/^##+ /, "") + "</h2>");
    else html.push("<p>" + line.replace(/^[-*] /, "・") + "</p>");
  }
  html.push('<p><a href="' + link + '">AI App Ideasで企画の詳細を読む</a></p>');
  return { title, link, html: html.join("") };
}
async function post(p, item, reserve) {
  stage = "duplicate check";
  await role(p, "link", "自分の記事").click();
  await p.waitForURL("https://note.com/notes");
  await p.getByRole("main").waitFor();
  await p
    .getByRole("main")
    .getByText(/記事|下書き|公開/)
    .first()
    .waitFor();
  ensure(!(await p.getByRole("main").innerText()).includes(item.title));
  stage = "editor";
  await role(p, "link", "新規投稿").click();
  await p.waitForURL(
    /^https:\/\/editor\.note\.com\/notes\/n[a-z0-9]+\/edit\/?$/,
  );
  const id = p.url().split("/")[4];
  const area = role(p, "textbox", "");
  await role(p, "textbox", "記事タイトル").fill(item.title);
  await area.click();
  await p.evaluate((html) => {
    const data = new DataTransfer();
    data.setData("text/html", html);
    document.activeElement.dispatchEvent(
      new ClipboardEvent("paste", {
        clipboardData: data,
        bubbles: true,
        cancelable: true,
      }),
    );
  }, item.html);
  await area.locator('a[href="' + item.link + '"]').waitFor();
  ensure((await area.innerText()).length > 120);
  await button(p, "公開に進む").click();
  stage = "free publication settings";
  const free = role(p, "radio", "無料");
  await free.waitFor();
  ensure(await free.isChecked());
  ensure(
    new URL(p.url()).pathname.replace(/\/$/, "") ===
      "/notes/" + id + "/publish",
  );
  const url = "https://note.com/" + author + "/n/" + id;
  stage = "durable duplicate guard";
  const sha = await reserve({ status: "pending", title: item.title, url });
  stage = "submit once; check article before any recovery";
  await button(p, "投稿する").click();
  await button(p, "リンクをコピー").waitFor({ timeout: 45000 });
  await p.goto(url, { waitUntil: "domcontentloaded" });
  await p.getByText(item.title, { exact: true }).first().waitFor();
  await p
    .locator('a[href="' + item.link + '"]')
    .first()
    .waitFor();
  return { sha, url };
}
async function publish(p, password) {
  stage = "publication history";
  if (!(await github("/git/ref/heads/" + branch)))
    await github("/git/refs", "POST", {
      ref: "refs/heads/" + branch,
      sha: process.env.GITHUB_SHA,
    });
  const prior = await github(recordPath + "?ref=" + branch);
  if (prior) {
    const result = JSON.parse(Buffer.from(prior.content, "base64").toString());
    stage = "previous attempt pending; inspect note before retrying";
    ensure(result.status === "published");
    console.log("Already published", result.url);
    return;
  }
  stage = "check today’s source and deployed page";
  const read = (dir) => fs.readFileSync(dir + "/" + day + ".md", "utf8");
  const item = prepare(day, read("note"), read("ideas"));
  const site = await fetch(item.link);
  ensure(site.ok && (await site.text()).includes("<article>"));
  // Fail closed across runs. Never loop on a login challenge.
  stage = "authentication paused; review the last cloud login";
  const authPath = "/contents/history/auth.json";
  const state = await github(authPath + "?ref=" + branch);
  ensure(
    !state ||
      JSON.parse(Buffer.from(state.content, "base64").toString()).status ===
        "ready",
  );
  const change = async (status, sha) =>
    github(authPath, "PUT", {
      branch,
      sha,
      message: "note authentication " + status,
      content: Buffer.from(JSON.stringify({ status, day })).toString("base64"),
    });
  const lock = await change("checking", state?.sha);
  try {
    ensure(await login(p, password));
  } catch (err) {
    await change("paused", lock.content.sha);
    throw err;
  }
  await change("ready", lock.content.sha);
  const { sha, url } = await post(p, item, record);
  stage = "publication receipt";
  await record({ status: "published", url, title: item.title }, sha);
  console.log("Published", url);
}
module.exports = { prepare, post };
