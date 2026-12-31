const test = require("node:test"),
  assert = require("node:assert/strict");
const fs = require("node:fs");
const { order, select, siteTask, url } = require("./queue");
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
  assert.throws(() => select(second, { ...assignment, [second]: "P0051" }, {}));
});
test("the site adds one idea a day on its own and note catches up in order", () => {
  const ahead = { ...assignment, [second]: "P0001", [third]: "P0051" };
  assert.equal(siteTask("2026-12-26", {}).state, "wait");
  const next = siteTask("2026-12-31", assignment);
  assert.deepEqual(
    [next.state, next.issue.id, next.articleDate, next.link],
    ["generate", "P0001", "2026-12-31", url("2026-12-31")],
  );
  // The second run of the day only checks what the first one made.
  const again = siteTask("2026-12-31", {
    ...assignment,
    "2026-12-31": "P0001",
  });
  assert.deepEqual([again.state, again.issue.id], ["ready", "P0001"]);
  assert.throws(() => siteTask(second, { ...assignment, [second]: "P0051" }));
  assert.throws(() => siteTask(first, ahead));

  // note resumes at its oldest missing article, one a day, and never repeats one.
  const idle = select(third, ahead, {});
  assert.deepEqual([idle.state, idle.articleDate], ["publish", first]);
  assert.equal(select(third, ahead, { [third]: receipt }).state, "posted");
  const resumed = select("2026-12-30", ahead, { [third]: receipt });
  assert.deepEqual(
    [resumed.state, resumed.issue.id, resumed.articleDate],
    ["publish", "P0001", second],
  );
  assert.throws(() =>
    select("2026-12-31", ahead, {
      [third]: receipt,
      "2026-12-30": { ...receipt, url: receipt.url + "4" },
    }),
  );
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
