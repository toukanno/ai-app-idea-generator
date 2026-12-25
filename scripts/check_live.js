const { chromium } = require("playwright");
const { linkFor, readTool } = require("./tools");
const verify = require("./verify_tool");
async function main(id) {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    await verify(await browser.newPage(), id, linkFor(id, readTool(id)));
  } finally {
    await browser.close();
  }
}
main(process.argv[2]).catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
