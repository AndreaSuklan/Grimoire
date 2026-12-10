#!/usr/bin/env node
/* Runs the app's built-in self-tests (index.html?selftest=1) in headless Chromium and
   exits non-zero if any test fails or the page throws. Used locally (`npm test`) and by CI.
   No build step: it serves the repo folder with a tiny static server. */
const http = require("http");
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const ROOT = path.resolve(__dirname, "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json",
  ".webmanifest": "application/manifest+json", ".png": "image/png", ".css": "text/css" };

function serve() {
  return new Promise(resolve => {
    const srv = http.createServer((req, res) => {
      const rel = decodeURIComponent(new URL(req.url, "http://x").pathname).replace(/^\/+/, "") || "index.html";
      const file = path.join(ROOT, rel);
      if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" });
      fs.createReadStream(file).pipe(res);
    });
    srv.listen(0, "127.0.0.1", () => resolve(srv));
  });
}

(async () => {
  const srv = await serve();
  const url = `http://127.0.0.1:${srv.address().port}/index.html?selftest=1`;
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const pageErrors = [];
  page.on("pageerror", e => pageErrors.push(e.message));
  page.on("dialog", d => d.dismiss());
  let code = 0;
  try {
    await page.goto(url);
    await page.waitForFunction(() => window.__selftest, null, { timeout: 120000 });
    const r = await page.evaluate(() => window.__selftest);
    const failed = r.results.filter(x => !x.ok);
    for (const f of failed) console.log(`FAIL  ${f.name}\n      ${f.msg}`);
    console.log(`\n${r.total - failed.length}/${r.total} self-tests passed`);
    if (failed.length) code = 1;
  } catch (e) {
    console.error("Self-tests did not finish:", e.message);
    code = 1;
  }
  if (pageErrors.length) { console.error("\nPage errors:\n  " + pageErrors.join("\n  ")); code = 1; }
  await browser.close();
  srv.close();
  process.exit(code);
})();
