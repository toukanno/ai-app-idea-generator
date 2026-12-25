const assert = require("node:assert/strict");
const { readTool } = require("./tools");
const { compute } = require("../docs/tool");
module.exports = async function verify(p, id, url) {
  const spec = readTool(id);
  p.setDefaultTimeout(9000);
  await p.goto(url);
  assert.equal(p.url(), url);
  await p.locator('article[data-id="' + id + '"]').waitFor();
  if (spec.kind === "memo") {
    await p.click("#memo [data-example]");
    assert.match(await p.textContent("#memo pre"), /console.trace/);
    return;
  }
  await p.locator("#tool[data-ready=yes]").waitFor();
  assert.equal(await p.textContent("#tool-title"), spec.title);
  assert.deepEqual(
    JSON.parse(await p.getAttribute("#tool", "data-settings")),
    spec,
  );
  await p.click("#tool [data-demo]");
  const result = compute(spec.kind, spec.samples);
  assert.equal(await p.textContent("#tool pre"), result.text);
  assert.ok(await p.isEnabled("[data-copy-result]"));
  if (spec.kind === "checklist")
    await p.locator("#tool input[type=checkbox]").first().check();
  else
    await p
      .locator("#tool textarea")
      .first()
      .fill(
        spec.kind === "difference"
          ? "追加の項目、確認用"
          : "変更,2" + (spec.kind === "priority" ? ",3" : ""),
      );
  assert.notEqual(await p.textContent("#tool pre"), result.text);
  assert.ok(await p.isEnabled("[data-copy-result]"));
  await p.click("[data-restore]");
  assert.ok(await p.isDisabled("[data-copy-result]"));
};
