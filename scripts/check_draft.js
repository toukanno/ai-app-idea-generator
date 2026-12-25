const fs = require("node:fs");
const { prepare } = require("./note");
const { readTool } = require("./tools");
const id = fs
  .readdirSync("ideas")
  .filter((x) => /^\d{4}-\d\d-\d\d\.md$/.test(x))
  .sort()
  .at(-1)
  .slice(0, 10);
const read = (dir) => fs.readFileSync(dir + "/" + id + ".md", "utf8");
const spec = readTool(id);
if (id >= "2026-12-27") {
  const assigned = require("../queue/assignments.json")[id];
  const issue = require("./queue").rows.find((r) => r.id === assigned);
  if (!issue || !read("ideas").includes(issue.problem))
    throw Error("Wrong queue item");
  console.log("Issue", assigned, issue.problem);
}
const draft = prepare(id, read("note"), read("ideas"));
if (!draft.html.includes('href="' + draft.link + '"'))
  throw Error("Missing tool link");
console.log(
  "Validated",
  id,
  spec.kind,
  spec.title,
  spec.test?.slice(1),
  draft.link,
);
