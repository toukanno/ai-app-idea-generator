// Mac publisher. Run reserve before clicking Publish. Confirm only after following the link on note.
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const assert = require("node:assert/strict");
const { day, plan } = require("./queue");
const { prepare } = require("./note");
const branch = "note-history";
const repo = "repos/toukanno/ai-app-idea-generator";
const [action, date, issueId, url] = process.argv.slice(2);
assert.ok(["reserve", "confirm"].includes(action));
assert.match(date, /^\d{4}-\d\d-\d\d$/);
assert.match(url, /^https:\/\/note\.com\/sasukele\/n\/n[a-z0-9]+$/);
function github(route, body) {
  return JSON.parse(
    execFileSync(
      "gh",
      [
        "api",
        repo + route,
        ...(body ? ["--method", "PUT", "--input", "-"] : []),
      ],
      { encoding: "utf8", input: body ? JSON.stringify(body) : undefined },
    ),
  );
}
function get(file) {
  const r = github("/contents/history/" + file + ".json?ref=" + branch);
  return {
    data: JSON.parse(Buffer.from(r.content, "base64").toString()),
    sha: r.sha,
  };
}
assert.equal(get("auth").data.status, "paused");
assert.equal(github("/actions/variables/NOTE_ENABLED").value, "false");
assert.equal(
  github("/git/ref/heads/main").object.sha,
  execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
);
const task = plan();
assert.equal(task.today, date);
assert.equal(task.issue.id, issueId);
const read = (dir) =>
  fs.readFileSync(dir + "/" + task.articleDate + ".md", "utf8");
const item = prepare(task.articleDate, read("note"), read("ideas"));
assert.equal(item.link, task.link);
assert.ok(read("ideas").includes(task.issue.problem));
const data = {
  issueId,
  articleDate: task.articleDate,
  link: item.link,
  title: item.title,
  url,
};
let sha;
if (action === "reserve") {
  assert.equal(task.state, "publish");
  execFileSync(process.execPath, ["scripts/check_live.js", task.articleDate], {
    stdio: "inherit",
  });
  data.status = "pending";
} else {
  assert.equal(task.state, "hold");
  const old = get(date);
  assert.deepEqual(old.data, { ...data, status: "pending" });
  sha = old.sha;
  data.status = "published";
  data.linkVerified = true;
}
assert.equal(day(), date);
const response = github("/contents/history/" + date + ".json", {
  branch,
  sha,
  message: issueId + " " + data.status,
  content: Buffer.from(JSON.stringify(data, null, 2)).toString("base64"),
});
assert.ok(response.content.sha);
console.log(data.status, issueId, url);
