// The R15 bodies in the new world (lane body-r15 round 2): the member island on the dev server, daylight, desktop, with
// ?r15= standing the three bodies (components/lab/R15Preview.tsx) beside today's character.
//   PORT=3484 node specs/evidence/body-r15/shoot.mjs <out-dir> <shot>...   (run through run.sh, under the browser lock)
// A shot: name=x,z[,idle|walk][,zoom][,side]. Idle shots are stills; walk shots record 8 s of video (webm).
import { createRequire } from "node:module";
import { mkdirSync, readdirSync, renameSync } from "node:fs";
const require = createRequire("/opt/homebrew/lib/node_modules/");
const { chromium } = require("playwright");
const [OUT, ...shots] = process.argv.slice(2), PORT = process.env.PORT ?? 3484;
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ channel: "chromium", headless: true, args: ["--mute-audio", "--use-angle=metal", "--ignore-gpu-blocklist"] });
for (const spec of shots) {
  const [name, rest] = spec.split("=");
  const [x, z, mode = "idle", zoom = "1", side = "1"] = rest.split(",");
  const walk = mode === "walk";
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, ...(walk ? { recordVideo: { dir: OUT, size: { width: 1280, height: 800 } } } : {}) });
  const page = await ctx.newPage();
  const url = process.env.BODY
    ? `http://localhost:${PORT}/student/dashboard?time=day&weather=clear&season=summer&at=${x},${z}&zoom=${zoom}&body=${process.env.BODY}`
    : `http://localhost:${PORT}/student/dashboard?time=day&weather=clear&season=summer&at=${x},${z}&r15=${mode}&r15side=${side}&zoom=${zoom}`;
  await page.goto(url, { timeout: 300000 });
  await page.getByRole("button", { name: "Skip", exact: true }).click({ timeout: 180000 }).catch(() => {});
  await page.waitForFunction(() => document.querySelector("canvas") && ![...document.querySelectorAll("[role=status]")].some(e => /Preparing the island|Tethos Island/.test(e.textContent) && !e.hasAttribute("data-leaving")), null, { timeout: 240000, polling: 250 })
    .catch(async e => { await page.screenshot({ path: `${OUT}/${name}-stuck.png` }); console.log(await page.evaluate(() => document.body.innerText.slice(0, 300))); });
  if (process.env.BODY) {
    await page.waitForTimeout(5000);
    // The player spawns facing away from the camera: a short step back turns them to face it.
    const keys = walk ? [["w", 2500], ["d", 1500], ["s", 2500], ["a", 1500]] : [["s", 250]];
    for (const [k, ms] of keys) { await page.keyboard.down(k); await page.waitForTimeout(ms); await page.keyboard.up(k); }
    await page.waitForTimeout(walk ? 500 : 2000);
  } else {
    await page.waitForTimeout(walk ? 9000 : 7000);
  }
  await page.screenshot({ path: `${OUT}/${name}.png` });
  console.log(`${OUT}/${name}.png`);
  const video = walk ? page.video() : null;
  await ctx.close();
  if (video) renameSync(await video.path(), `${OUT}/${name}.webm`);
}
await browser.close();
