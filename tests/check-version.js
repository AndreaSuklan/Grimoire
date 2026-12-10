#!/usr/bin/env node
/* Keeps the one release number consistent (and the offline file list complete):
   - sw.js CACHE_VERSION "grimoire-vNN" and the footer comment of index.html "<!-- Grimoire vNN -->" must match;
   - with a git base ref as argument (CI on pull requests), any change to an app file must come with a new
     CACHE_VERSION, otherwise installed phones keep serving the old cached files. */
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
const ROOT = path.resolve(__dirname, "..");
const sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const swV = (/CACHE_VERSION\s*=\s*"grimoire-v(\d+)"/.exec(sw) || [])[1];
const footV = (/<!--\s*Grimoire v(\d+)\s*-->\s*$/.exec(html) || [])[1];
let bad = false;
if (!swV) { console.error('sw.js: CACHE_VERSION = "grimoire-vNN" not found'); bad = true; }
if (!footV) { console.error('index.html: last line must be <!-- Grimoire vNN -->'); bad = true; }
if (swV && footV && swV !== footV) { console.error(`Version mismatch: sw.js v${swV}, index.html footer v${footV}`); bad = true; }
/* every script index.html loads must exist and be precached by sw.js, or the app breaks offline */
for (const [, src] of html.matchAll(/<script\s+src="([^"]+)"/g)) {
  if (!fs.existsSync(path.join(ROOT, src))) { console.error(`index.html loads ${src}, which doesn't exist`); bad = true; }
  if (!sw.includes(`"./${src}"`)) { console.error(`index.html loads ${src} but sw.js ASSETS doesn't list "./${src}"`); bad = true; }
}
const base = process.argv[2];
if (base && swV) {
  const changed = execSync(`git diff --name-only ${base}...HEAD`, { cwd: ROOT }).toString().split("\n").filter(Boolean);
  const APP = ["index.html", "manifest.webmanifest", "icon-192.png", "icon-512.png"];
  const appChanged = changed.filter(f => APP.includes(f) || /^(js|data|css)\//.test(f));
  if (appChanged.length) {
    const oldSw = execSync(`git show ${base}:sw.js`, { cwd: ROOT }).toString();
    const oldV = (/CACHE_VERSION\s*=\s*"grimoire-v(\d+)"/.exec(oldSw) || [])[1];
    if (oldV && +swV <= +oldV) { console.error(`App files changed (${appChanged.join(", ")}) but sw.js is still v${swV}: bump CACHE_VERSION`); bad = true; }
  }
}
if (bad) process.exit(1);
console.log(`Version v${swV} OK`);
