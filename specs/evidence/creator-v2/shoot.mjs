// The reflection creator on her 2 m body (lane creator-v2): one still per shot on /lab/creator. Headless Chromium,
// muted, signed out on the dev server (Supabase env blanked), the shared browser lock held by the caller.
//   node specs/evidence/creator-v2/shoot.mjs <out_dir> <name>:<stage>:<category>[:<w>x<h>][:<choices>][:<body>][:<tile>] ...
// <tile>: click that option tile in the category first (a shirt swap). CAM= JSON {pos, look, fov} frees the camera.
// stage lean|stand|rise|old (old: today's body, today's framing); category a rail id (head, hair, eyes, tops, bottoms,
// shoes, ...). Each writes <name>.png (the whole screen) and <name>-scene.png (the scene column). FIT= JSON lays over
// window.__creatorFit; STAGES= JSON over window.__stages (live tuning).
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const require = createRequire("/opt/homebrew/lib/node_modules/");
const { chromium } = require("playwright");

const [OUT, ...SHOTS] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const HOST = process.env.HOST ?? "http://localhost:3187";
const browser = await chromium.launch({ headless: true, args: ["--mute-audio", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] });
const sleep = ms => new Promise(r => setTimeout(r, ms));
for (const shot of SHOTS) {
  const [name, stage, cat, sz, choices = "", bd, tile = ""] = shot.split(":"), size = sz || "1440x900", body = bd || "girl";
  const [w, h] = size.split("x").map(Number), phone = w < 600;
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: phone ? 2 : 1, isMobile: phone, hasTouch: phone });
  const page = await ctx.newPage();
  page.on("pageerror", e => console.log(name, "pageerror", e.message.slice(0, 300)));
  page.on("console", m => { if (m.type() === "error" && !/Failed to load resource|supabase|401|503|404|500|ERR_CONNECTION/i.test(m.text())) console.log(name, "console", m.text().slice(0, 300)); });
  const q = new URLSearchParams({ body: stage === "old" ? "old" : body, stage, ...(choices ? { choices } : {}), ...(process.env.NOSKIN ? { noskin: "1" } : {}), ...(process.env.PLAIN ? { plainmat: "1" } : {}), ...(process.env.LOOK ? { look: process.env.LOOK } : {}) });
  await page.goto(`${HOST}/lab/creator?${q}`, { waitUntil: "domcontentloaded", timeout: 600000 });
  await page.addStyleTag({ content: "nav, nextjs-portal { display: none !important; }" }).catch(() => {});
  await page.waitForSelector('[data-testid="reflection-yes"]', { timeout: 600000 });
  if (stage !== "old") await page.waitForFunction(() => (window.__creatorDressed ?? 0) >= 2, null, { timeout: 300000 }).catch(() => console.log(name, "not dressed"));
  if (process.env.FIT) await page.evaluate(f => Object.assign(window.__creatorFit, JSON.parse(f)), process.env.FIT);
  if (process.env.STAGES) await page.evaluate(f => { const s = JSON.parse(f); for (const k in s) { const t = window.__stages[k]; Object.assign(t.you, s[k].you ?? {}); for (const v in s[k].views ?? {}) Object.assign(t.views[v], s[k].views[v]); } }, process.env.STAGES);
  await page.click(`[data-cat="${cat}"]`).catch(() => console.log(name, "no category", cat));
  if (tile) { await sleep(600); const tiles = await page.$$('[role="tabpanel"] ul button'); await tiles[+tile]?.click(); if (process.env.DEBUG) console.log(name, "clicked", await tiles[+tile]?.getAttribute("aria-label")); }
  if (process.env.HER) await page.evaluate(c => { const h = JSON.parse(c); for (const k in h) Object.assign(window.__her[k], h[k]); }, process.env.HER);
  if (process.env.POSE) await page.evaluate(c => { window.__creatorPose = c; }, process.env.POSE);
  if (process.env.CAM) await page.evaluate(c => { window.__creatorCam = JSON.parse(c); }, process.env.CAM);
  await sleep(+(process.env.SETTLE ?? 4500));
  if (process.env.DEBUG) console.log(name, "debug", JSON.stringify(await page.evaluate(() => ({ dress: window.__dressDebug, body: window.__body && { pose: window.__body.pose, speed: window.__body.speed, play: window.__body.play }, dressed: window.__creatorDressed}))));
  await page.screenshot({ path: `${OUT}/${name}.png` });
  const clip = await page.evaluate(() => { const r = document.querySelector('[data-testid="reflection-yes"]').parentElement.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; });
  await page.screenshot({ path: `${OUT}/${name}-scene.png`, clip });
  console.log("shot", name);
  await ctx.close();
}
await browser.close();
