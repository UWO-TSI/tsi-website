// The arrival's crossing on the bigger boat (lane creator-v2): the reflection creator, "That's me", then the golden-hour
// crossing with her on the bench and the landing at the wharf, as stills. Headless, muted, signed out on the dev server,
// under the browser lock (run-crossing.sh). node specs/evidence/creator-v2/crossing.mjs <out_dir>
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const require = createRequire("/opt/homebrew/lib/node_modules/");
const { chromium } = require("playwright");
const [OUT] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await chromium.launch({ headless: true, args: ["--mute-audio", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
page.on("pageerror", e => console.log("pageerror", e.message.slice(0, 200)));
await page.goto("http://localhost:3187/lab/island", { waitUntil: "domcontentloaded", timeout: 300000 });
await page.evaluate(() => { localStorage.clear(); localStorage.setItem("tsi.gift.later", new Date().toISOString().slice(0, 10)); });
await page.goto("http://localhost:3187/lab/island?arrival=1&body=girl", { waitUntil: "domcontentloaded", timeout: 300000 });
await page.addStyleTag({ content: "#island-options, [aria-controls='island-options'], nav, nextjs-portal { display: none !important; }" }).catch(() => {});
await page.waitForSelector('[data-testid="reflection-yes"]', { timeout: 420000 });
await sleep(5000);
await page.screenshot({ path: `${OUT}/creator.png` });
const name = await page.$('[data-testid="reflection-creator"] input');
if (name) await name.fill("Tester");
await page.$eval('[data-testid="reflection-yes"]', b => b.click());
const t0 = Date.now();
for (const t of [4, 9, 14, 19, 25, 32]) {
  await sleep(Math.max(0, t * 1000 - (Date.now() - t0)));
  await page.screenshot({ path: `${OUT}/crossing-${String(t).padStart(2, "0")}.png` });
  console.log("shot", t, await page.evaluate(() => window.__arrival?.state?.()?.phase ?? "?"));
}
await browser.close();
