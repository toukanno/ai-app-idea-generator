const { chromium } = require("playwright");
const fs = require("node:fs");
const { issues } = require("./editorial");
const author = "sasukele";
const day = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });
let stage = "initialization";
function ensure(ok) {
  if (!ok) throw Error(stage);
}
const role = (p, r, name) => p.getByRole(r, { name, exact: true });
const button = (p, n) => role(p, "button", n);
function authFailure(text, codes) {
  if (
    /本人確認|認証コード|確認コード|パスキー|ロボット|captcha|セキュリティチェック|画像認証/i.test(
      text,
    )
  )
    return "interactive verification";
  if (codes.has(429) || /試行回数|制限|しばらく|時間を[お置]いて/.test(text))
    return "temporary restriction";
  if (
    /パスワード.*(確認|正しく|違い|誤り)|ログイン情報/.test(text) ||
    codes.has(401)
  )
    return "credentials rejected";
  if (codes.has(403)) return "access denied";
  if ([...codes].some((x) => x >= 500)) return "service unavailable";
  return "unconfirmed";
}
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
  const before = new Set((await p.locator("body").innerText()).split("\n"));
  const codes = new Set();
  p.on("response", (r) => {
    const u = new URL(r.url());
    if (
      u.origin === "https://note.com" &&
      r.request().method() === "POST" &&
      r.status() >= 400
    )
      codes.add(r.status());
  });
  await submit.click();
  stage = "login result";
  try {
    await button(p, "メニュー").waitFor({ timeout: 30000 });
  } catch {
    const changes = (await p.locator("body").innerText())
      .split("\n")
      .filter((x) => !before.has(x))
      .join("\n");
    const category = authFailure(changes, codes);
    stage = "login: " + category;
    console.error(
      "Login category:",
      category,
      "HTTP status codes:",
      [...codes].join(",") || "none",
    );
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
const t = require("./tools");
function prepare(date, md, idea, spec = t.readTool(date)) {
  const link = t.linkFor(date, spec);
  const footer = t.footer(date, spec);
  ensure(md.trim().endsWith(footer));
  const article = md.trim().slice(0, -footer.length).trim();
  const problems = issues(article, idea);
  if (problems.length) throw Error("Editorial review: " + problems.join(", "));
  const [head, ...lines] = article.split("\n");
  ensure(
    (spec.kind === "memo" || lines.join("\n").includes(spec.title)) &&
      idea.includes(spec.title),
  );
  if (spec.kind === "custom")
    ensure(
      spec.test.slice(1).every((value) => lines.join("\n").includes(value)),
    );
  const title = head.slice(2).trim();
  const html = [];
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
  html.push("<p>AIを活用した企画記事です。本文の利用例は架空です。</p>");
  html.push(
    '<p><a href="' +
      link +
      '">' +
      spec.title.replaceAll("&", "&amp;") +
      "を試す（登録不要・無料）</a></p>",
  );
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
function deployed(html, date) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    html.includes('<article data-id="' + date + '">') &&
    html.includes("</article>")
  );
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
  const task = require("./queue").plan(day);
  if (["done", "posted", "wait"].includes(task.state)) return;
  ensure(task.state === "publish");
  const source = task.articleDate;
  const meta = { articleDate: source, issueId: task.issue.id, link: task.link };
  stage = "check source and deployed page";
  const read = (dir) => fs.readFileSync(dir + "/" + source + ".md", "utf8");
  const item = prepare(source, read("note"), read("ideas"));
  ensure(item.link === task.link && read("ideas").includes(task.issue.problem));
  const site = await fetch(item.link);
  ensure(site.ok && deployed(await site.text(), source));
  const preview = await p.context().browser().newPage();
  try {
    await require("./verify_tool")(preview, source, item.link);
  } finally {
    await preview.close();
  }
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
  const { sha, url } = await post(p, item, (data) =>
    record({ ...data, ...meta }),
  );
  stage = "publication receipt";
  await record(
    {
      status: "published",
      url,
      title: item.title,
      ...meta,
      linkVerified: true,
    },
    sha,
  );
  console.log("Published", url);
}
module.exports = { prepare, post, authFailure, deployed };
