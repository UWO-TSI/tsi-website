// The bigger boat at the wharf (lane creator-v2): her 2 m body on the member island's jetty, the boat moored, then a
// boat trip (the step aboard, the bench, under way). Headless, muted, signed out on the dev server, under the browser
// lock (run-wharf.sh). node specs/evidence/creator-v2/wharf.mjs <out_dir>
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
// The wharf landmark at (90.8, 46), turned -90 degrees: a dock point (x, z) is world (90.8 - z, 46 + x).
const W = (x, z) => [90.8 - z, 46 + x];
const [sx, sz] = W(0.62, -2.34);
await page.goto(`http://localhost:3187/student/dashboard?body=girl&time=day&weather=clear&season=summer&at=${sx},${sz}`, { timeout: 300000 });
// Signed out with no saved look, the island first offers the character card: skip it.
const skipper = setInterval(() => page.click('button:has-text("Skip")', { timeout: 500 }).catch(() => {}), 3000);
await page.waitForFunction(() => window.__move && window.__orbit && document.querySelector("canvas") && ![...document.querySelectorAll("[role=status]")].some(e => /Preparing the island|Tethos Island/.test(e.textContent) && !e.hasAttribute("data-leaving")), null, { timeout: 420000, polling: 250 })
  .catch(async e => { await page.screenshot({ path: `${OUT}/stuck.png` }); console.log("stuck", await page.evaluate(() => [!!window.__move, !!window.__orbit, document.body.innerText.slice(0, 400)])); throw e; });
clearInterval(skipper);
await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" }).catch(() => {});
await sleep(4000);
const orbit = o => page.evaluate(v => { Object.assign(window.__orbit.orbit.target, v); window.__orbit.orbit.idle = 0; }, o);
const shot = async n => { await sleep(1800); await page.screenshot({ path: `${OUT}/${n}.png` }); console.log("shot", n); };
// The game's own camera, round the moored boat: from the pier, from the land end, from out at sea.
await page.evaluate(([x, z]) => window.__move.teleport(x, z, Math.PI / 2), [sx, sz]);
for (const [n, yaw] of [["moored-pier", Math.PI / 2], ["moored-land", Math.PI * 0.95], ["moored-sea", Math.PI * 0.1]]) { await orbit({ yaw, zoom: 1.3 }); await shot(n); }
// The trip: the wharf's prompt (E), then the first choice offered.
await orbit({ yaw: Math.PI / 2, zoom: 1 });
await page.keyboard.press("e"); await sleep(1500);
const choice = await page.$$('[role="dialog"] button, [role="menu"] button');
console.log("choices", await Promise.all(choice.map(b => b.textContent())));
if (choice[0]) await choice[0].click();
for (const [n, t] of [["trip-step", 2500], ["trip-seat", 3500], ["trip-under-way", 5000]]) { await sleep(t); await page.screenshot({ path: `${OUT}/${n}.png` }); console.log("shot", n); }
await browser.close();
