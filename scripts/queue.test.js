const test = require("node:test"),
  assert = require("node:assert/strict");
const fs = require("node:fs");
const { order, select, url } = require("./queue");
const { parse, footer } = require("./tools");
const { prepare } = require("./note");
const first = "2026-12-27",
  second = "2026-12-28",
  third = "2026-12-29";
const assignment = { [first]: order[0].id };
const receipt = {
  status: "published",
  issueId: order[0].id,
  articleDate: first,
  url: "https://note.com/sasukele/n/n123",
  link: url(first),
  linkVerified: true,
};
test("queue pauses on uncertainty and reuses unpublished work without skipping or doubling up", () => {
  assert.equal(select("2026-12-26", {}, {}).state, "wait");
  assert.equal(select(first, {}, {}).issue.id, "P0174");
  assert.equal(select(second, assignment, {}).articleDate, first);
  assert.equal(select(second, assignment, {}).state, "publish");
  assert.equal(
    select(second, assignment, { [first]: { ...receipt, status: "pending" } })
      .state,
    "hold",
  );
  assert.equal(
    select(second, assignment, { [second]: receipt }).state,
    "posted",
  );
  assert.equal(
    select(third, assignment, { [second]: receipt }).issue.id,
    "P0001",
  );
  for (const bad of [
    { linkVerified: false },
    { issueId: "P0001" },
    { link: url(second) },
    { status: "unknown" },
  ])
    assert.throws(() =>
      select(second, assignment, { [first]: { ...receipt, ...bad } }),
    );
  assert.throws(() => select(second, { ...assignment, [second]: "P0001" }, {}));
});
test("all 1000 assignments are unique and stop after the last confirmed note", () => {
  const assignments = {},
    history = {};
  assert.equal(new Set(order.map((r) => r.id)).size, 1000);
  for (const [i, issue] of order.entries()) {
    const date = new Date(Date.parse(first) + 86400000 * i)
      .toISOString()
      .slice(0, 10);
    assignments[date] = issue.id;
    history[date] = {
      ...receipt,
      issueId: issue.id,
      articleDate: date,
      link: url(date),
      url: receipt.url + i,
    };
  }
  const result = select("2030-01-01", assignments, history);
  assert.equal(result.state, "done");
  assert.equal(result.count, 1000);
});
test("prepared editions use assigned problems, real results and direct free links", () => {
  for (const name of fs
    .readdirSync("editions")
    .filter((n) => n.endsWith(".json"))) {
    const id = name.slice(0, -5);
    const raw = fs.readFileSync("editions/" + name, "utf8");
    const { idea, spec } = parse(raw, "__no_history__");
    assert.equal(JSON.parse(raw).issueId, id);
    assert.ok(idea.includes(order.find((r) => r.id === id).problem));
    const draft =
      fs.readFileSync("editions/" + id + ".md", "utf8").trim() +
      "\n\n" +
      footer(first, spec);
    assert.equal(prepare(first, draft, idea, spec).link, url(first));
  }
});
