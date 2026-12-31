const { createHash } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
// Content hash, so a changed file is never served from an old browser cache.
module.exports = (file) =>
  file +
  "?v=" +
  createHash("sha256")
    .update(fs.readFileSync(path.join(__dirname, "../docs", file)))
    .digest("hex")
    .slice(0, 8);
