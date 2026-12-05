// Occluder-cut stills (specs/lanes/occluder-fix.md): the plaza at the lowest tilt, the same angles before and after.
//   PORT=3497 node specs/evidence/occluder-fix/shoot.mjs <out_dir> <prefix>
// Needs a dev server on PORT with NEXT_PUBLIC_GAME_WORLD=new (serve.sh). Prints each case's cut decision when a
// temporary dev hook sets window.__cut in useFollowCamera (IslandAtmosphere.tsx; not committed), else null.
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";

const require = createRequire("/opt/homebrew/lib/node_modules/");
const { chromium } = require("playwright");
const [OUT, PREFIX = "shot"] = process.argv.slice(2);
const PORT = Number(process.env.PORT ?? 3497);
const PITCH_MIN = 0.35;
// yaw: the camera sits at -(sin yaw, cos yaw) from you, so yaw PI/2 looks east from the west.
const CASES = [
  { id: "a-monument", at: "22,47", yaw: Math.PI },
  { id: "b-shop-front", at: "35,56", yaw: 7 * Math.PI / 8 },
  { id: "c-house-east", at: "37,57", yaw: 11 * Math.PI / 8 },
  { id: "d-house-south", at: "28,40", yaw: Math.PI / 4 },
  { id: "e-behind-shop", at: "33,73", yaw: 0 },
];
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ headless: true, args: ["--mute-audio", "--use-angle=metal", "--ignore-gpu-blocklist"] });
const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
await ctx.addInitScript(() => { try {
  localStorage.setItem("tsi.welcomed.v1", "1");
  localStorage.setItem("tsi.gift.later", new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto" }));
  localStorage.setItem("tsi.liteMode.v1", "false");
  localStorage.setItem("tsi.shadows.v1", "true");
  localStorage.setItem("tsi.look.v1", JSON.stringify({ skin: 3, hair: 2, eyes: "F1.1", mouth: "M1.1", brows: "brow_soft", extras: [], bangs: "bangs_curtain", back: "back_bob", top: "top_hoodie", bottom: "bottom_joggers", onepiece: null, shoes: "shoes_sneakers", acc: {}, colors: {} }));
  localStorage.setItem("tsi.camera.v1", JSON.stringify({ yaw: 0, pitch: 0.35, zoom: 1.4, mouseLook: false, autoFollow: false, sensitivity: 1, invertY: false }));
} catch {} });
const page = await ctx.newPage();
page.on("pageerror", e => console.log("pageerror", String(e).slice(0, 300)));
await page.goto(`http://localhost:${PORT}/lab/island?at=${CASES[0].at}&at=12:00&weather=clear`, { waitUntil: "domcontentloaded", timeout: 540000 });
await page.waitForFunction(() => !!window.__move?.sim?.current && !!window.__orbit, null, { timeout: 300000 }).catch(async e => { await page.screenshot({ path: `${OUT}/${PREFIX}-stuck.jpg`, type: "jpeg", quality: 50 }); throw e; });
await page.waitForTimeout(8000);
await page.evaluate(() => { const g = window.__governor; if (g) { g.hold = 1e9; g.set(0); } });
await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" }).catch(() => {});
for (const c of CASES) {
  await page.evaluate(([x, z, yaw, pitch]) => {
    window.__move.teleport(x, z, 0);
    for (const v of [window.__orbit.orbit.target, window.__orbit.orbit.view]) { v.yaw = yaw; v.pitch = pitch; v.zoom = 1.4; }
  }, [...c.at.split(",").map(Number), c.yaw, PITCH_MIN]);
  await page.waitForTimeout(3000);
  const cut = await page.evaluate(() => window.__cut ? { cut: +window.__cut.cut.toFixed(2), blocked: window.__cut.blocked, ground: window.__cut.ground, py: +window.__cut.py.toFixed(2), gy: +window.__cut.gy.toFixed(2), cam: window.__cut.cam.map(v => +v.toFixed(1)), hits: window.__cut.hits.map(o => `${o.x},${o.z},${o.y1.toFixed(1)}`) } : null);
  await page.screenshot({ path: `${OUT}/${PREFIX}-${c.id}.jpg`, type: "jpeg", quality: 72, clip: { x: 200, y: 90, width: 560, height: 380 } });
  console.log(c.id, JSON.stringify(cut));
}
await browser.close();
