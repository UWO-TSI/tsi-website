// The reflection creator on her 2 m body (lane creator-v2): one still per shot on /lab/creator. Headless Chromium,
// muted, signed out on the dev server (Supabase env blanked), the shared browser lock held by the caller (run.sh).
//   node specs/evidence/creator-v2/shoot.mjs <out_dir> <name>:<body>:<category>[:<w>x<h>][:<choices>][:<tile>] ...
// body: girl | boy | old (today's body and framing). Empty fields take their default (girl, 1440x900, clear).
// tile: click that option tile in the category first. Env: SETTLE (ms after the category opens), CAM (a free camera,
// {pos, look, fov} in world m; CAMS: one per shot name, {name: cam}), LOOKS (a starting look per shot name, {name: look}), HER (laid over window.__her), POSE (her clip), DEBUG (prints her motion).
// Each shot writes <name>.png (the whole screen) and <name>-scene.png (the scene column).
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
  const [name, bd, cat, sz, choices = "", tile = ""] = shot.split(":"), body = bd || "girl", size = sz || "1440x900";
  const [w, h] = size.split("x").map(Number), phone = w < 600;
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: phone ? 2 : 1, isMobile: phone, hasTouch: phone });
  const page = await ctx.newPage();
  page.on("pageerror", e => { if (!/Hydration/.test(e.message)) console.log(name, "pageerror", e.message.slice(0, 300)); });
  page.on("console", m => { if (m.type() === "error" && !/Failed to load resource|supabase|401|503|404|500|ERR_CONNECTION|Hydration/i.test(m.text())) console.log(name, "console", m.text().slice(0, 300)); });
  const look = process.env.LOOKS ? JSON.parse(process.env.LOOKS)[name] : null;
  const q = new URLSearchParams({ body, ...(choices ? { choices } : {}), ...(look ? { look: JSON.stringify(look) } : {}) });
  await page.goto(`${HOST}/lab/creator?${q}`, { waitUntil: "domcontentloaded", timeout: 600000 });
  await page.addStyleTag({ content: "nav, nextjs-portal { display: none !important; }" }).catch(() => {});
  await page.waitForSelector('[data-testid="reflection-yes"]', { timeout: 600000 });
  if (body !== "old") await page.waitForFunction(() => !!window.__body, null, { timeout: 300000 }).catch(() => console.log(name, "no body"));
  if (process.env.HER) await page.evaluate(c => { const v = JSON.parse(c); for (const k in v) Object.assign(window.__her[k], v[k]); }, process.env.HER);
  if (process.env.POSE) await page.evaluate(c => { window.__creatorPose = c; }, process.env.POSE);
  const cam = process.env.CAMS ? JSON.parse(process.env.CAMS)[name] : process.env.CAM && JSON.parse(process.env.CAM);
  if (cam) await page.evaluate(c => { window.__creatorCam = c; }, cam);
  await page.click(`[data-cat="${cat}"]`).catch(() => console.log(name, "no category", cat));
  if (tile) { await sleep(600); const tiles = await page.$$('[role="tabpanel"] ul button'); await tiles[+tile]?.click(); }
  await sleep(+(process.env.SETTLE ?? 4500));
  if (process.env.DEBUG) console.log(name, "debug", JSON.stringify(await page.evaluate(() => window.__body && { pose: window.__body.pose, speed: window.__body.speed })));
  await page.screenshot({ path: `${OUT}/${name}.png` });
  const clip = await page.evaluate(() => { const r = document.querySelector('[data-testid="reflection-yes"]').parentElement.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; });
  await page.screenshot({ path: `${OUT}/${name}-scene.png`, clip });
  console.log("shot", name);
  await ctx.close();
}
await browser.close();
