const fs = require("node:fs");
const { execFileSync } = require("node:child_process");
const assert = require("node:assert/strict");
const rows = require("../queue/issues.json");
const start = "2026-12-27";

assert.equal(rows.length, 1000);
assert.equal(new Set(rows.map((r) => r.problem)).size, 1000);
assert.equal(new Set(rows.map((r) => r.tool)).size, 1000);
const groups = new Map();
rows.forEach((r, i) => {
  assert.equal(r.id, "P" + String(i + 1).padStart(4, "0"));
  assert.ok(
    [r.category, r.context, r.problem, r.tool].every(
      (v) => typeof v === "string" && v.trim(),
    ),
  );
  if (!groups.has(r.category)) groups.set(r.category, []);
  groups.get(r.category).push(r);
});
assert.equal(groups.size, 20);
for (const g of groups.values()) assert.equal(g.length, 50);
const order = [
  rows[173],
  ...Array.from({ length: 50 }, (_, i) => [...groups.values()].map((g) => g[i]))
    .flat()
    .filter((r) => r.id !== "P0174"),
];
const day = (offset = 0) =>
  new Date(Date.now() + offset * 86400000).toLocaleDateString("sv-SE", {
    timeZone: "Asia/Tokyo",
  });
const url = (date) => require("./base") + "ideas/" + date + ".html#tool";
function history() {
  const git = (...args) =>
    execFileSync("git", args, { encoding: "utf8", maxBuffer: 8 * 1024 * 1024 });
  git(
    "fetch",
    "--quiet",
    "--no-tags",
    "--depth=1",
    "origin",
    "refs/heads/note-history",
  );
  const ref = git("rev-parse", "FETCH_HEAD").trim();
  const entries = git("ls-tree", ref, "history/")
    .trim()
    .split("\n")
    .map((line) => line.split(/\s+/))
    .filter((r) => /^history\/\d{4}-\d\d-\d\d\.json$/.test(r[3]));
  assert.ok(
    entries.some((e) => e[3] === "history/2026-12-26.json"),
    "履歴の起点が見つかりません",
  );
  const stream = execFileSync("git", ["cat-file", "--batch"], {
    input: entries.map((r) => r[2]).join("\n") + "\n",
    maxBuffer: 8 * 1024 * 1024,
  });
  let pos = 0;
  return Object.fromEntries(
    entries.map(([, type, sha, file]) => {
      const end = stream.indexOf(10, pos),
        [hash, kind, size] = stream.subarray(pos, end).toString().split(" ");
      assert.ok(
        type === "blob" && hash === sha && kind === "blob" && +size <= 50000,
      );
      pos = end + 1;
      const receipt = JSON.parse(
        stream.subarray(pos, pos + Number(size)).toString(),
      );
      pos += Number(size) + 1;
      return [file.slice(8, -5), receipt];
    }),
  );
}
// The site: one new idea a day, whatever note is doing. A missed day is not made up.
function siteTask(today, assignments) {
  const dates = Object.keys(assignments).sort();
  dates.forEach((date, i) =>
    assert.ok(
      date >= start &&
        date <= today &&
        order[i] &&
        assignments[date] === order[i].id,
      "割当順の不一致",
    ),
  );
  const count = dates.length;
  const state =
    today < start
      ? "wait"
      : assignments[today]
        ? "ready"
        : order[count]
          ? "generate"
          : "done";
  return {
    today,
    state,
    count,
    remaining: order.length - count,
    articleDate: today,
    issue: state === "ready" ? order[count - 1] : order[count],
    link: url(today),
  };
}
// note: the oldest article that is not there yet, at most one a day.
function select(today, assignments, receipts) {
  const dates = Object.keys(assignments).sort();
  const byArticle = new Map(),
    published = new Set(),
    links = new Set();
  let last = "";
  for (const [date, r] of Object.entries(receipts).sort(([a], [b]) =>
    a.localeCompare(b),
  )) {
    if (date < start) continue;
    assert.ok(
      r && ["pending", "published"].includes(r.status),
      "不明な投稿状態",
    );
    const article = r.articleDate;
    assert.ok(
      article &&
        article >= start &&
        article <= date &&
        article > last &&
        date <= today &&
        assignments[article] === r.issueId &&
        r.link === url(article),
      "投稿と課題またはリンクが一致しません",
    );
    assert.ok(
      !byArticle.has(article) &&
        !links.has(r.url) &&
        /^https:\/\/note\.com\/sasukele\/n\/n[a-z0-9]+$/.test(r.url),
      "記事の重複または不正な投稿先",
    );
    last = article;
    links.add(r.url);
    byArticle.set(article, r);
    if (r.status === "published") {
      assert.equal(r.linkVerified, true, "公開リンク未確認");
      published.add(r.issueId);
    }
  }
  dates.forEach((date, i) => {
    assert.ok(
      date >= start &&
        date <= today &&
        order[i] &&
        assignments[date] === order[i].id,
      "割当順の不一致",
    );
  });
  const count = published.size,
    issue = order[count],
    articleDate = dates[count] || (today < start ? start : today);
  const state =
    today < start
      ? "wait"
      : !issue
        ? "done"
        : byArticle.get(articleDate)?.status === "pending"
          ? "hold"
          : receipts[today]
            ? "posted"
            : dates[count]
              ? "publish"
              : "generate";
  return {
    today,
    state,
    count,
    remaining: order.length - count,
    articleDate,
    issue,
    link: url(articleDate),
    next: order[count + 1],
  };
}
const file = "queue/assignments.json";
function planSite(today = day()) {
  const assignments = JSON.parse(fs.readFileSync(file));
  const result = siteTask(today, assignments);
  result.prepare = order
    .slice(result.count, result.count + 4)
    .find(
      (r) =>
        !fs.existsSync("editions/" + r.id + ".json") &&
        !fs.existsSync("editions/" + r.id + ".md"),
    );
  for (const date of Object.keys(assignments)) {
    for (const path of [
      "ideas/" + date + ".md",
      "tools/" + date + ".json",
      "note/" + date + ".md",
    ])
      assert.ok(fs.existsSync(path), "割当の生成物がありません " + path);
  }
  for (const dir of ["ideas", "note", "tools"]) {
    for (const name of fs.readdirSync(dir)) {
      const d = name.slice(0, 10);
      if (/^\d{4}-\d\d-\d\d\.(md|json)$/.test(name) && d >= start)
        assert.ok(assignments[d], "未登録の生成物 " + name);
    }
  }
  return result;
}
function plan(today = day()) {
  const site = planSite(today);
  return {
    ...select(today, JSON.parse(fs.readFileSync(file)), history()),
    prepare: site.prepare,
    site,
  };
}
function generate(task) {
  assert.equal(task.state, "generate");
  const date = task.articleDate;
  const assignments = JSON.parse(fs.readFileSync(file));
  assert.ok(
    !assignments[date] && !Object.values(assignments).includes(task.issue.id),
  );
  execFileSync(process.execPath, ["scripts/generate_idea.js"], {
    env: { ...process.env, QUEUE_ID: task.issue.id, QUEUE_DATE: date },
    stdio: "inherit",
  });
  for (const name of [
    "ideas/" + date + ".md",
    "tools/" + date + ".json",
    "note/" + date + ".md",
  ])
    assert.ok(fs.existsSync(name));
  assert.ok(
    fs
      .readFileSync("note/" + date + ".md", "utf8")
      .trimEnd()
      .endsWith(task.link),
  );
  assignments[date] = task.issue.id;
  fs.writeFileSync(file, JSON.stringify(assignments, null, 2) + "\n");
}
if (require.main === module) {
  const cmd = process.argv[2] || "status";
  const target = day(
    cmd === "tomorrow" || process.env.PREVIEW_ONLY === "yes" ? 1 : 0,
  );
  // Adding an idea never reads the note history, so a stopped note cannot stop the site.
  const task = ["generate", "trial"].includes(cmd)
    ? planSite(target)
    : plan(target);
  console.log(JSON.stringify(task, null, 2));
  if (task.state === "hold") throw Error("前回の投稿結果を確認してください");
  if (cmd === "generate" && task.state === "generate") generate(task);
  if (cmd === "trial") {
    const issue = order.find((r) => r.id === process.argv[3]);
    assert.ok(
      issue &&
        fs.existsSync("editions/" + issue.id + ".json") &&
        fs.existsSync("editions/" + issue.id + ".md"),
    );
    const articleDate = day(1);
    assert.ok(!fs.existsSync("ideas/" + articleDate + ".md"));
    generate({ state: "generate", issue, articleDate, link: url(articleDate) });
  }
  if (cmd === "generate" && process.env.GITHUB_OUTPUT)
    fs.appendFileSync(
      process.env.GITHUB_OUTPUT,
      "date=" +
        task.articleDate +
        "\nactive=" +
        ["generate", "ready"].includes(task.state) +
        "\n",
    );
}
module.exports = {
  rows,
  order,
  siteTask,
  select,
  plan,
  planSite,
  day,
  url,
  generate,
};
