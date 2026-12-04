// The arrival's crossing on her body (lane body-push round 2, walkthrough bug 6): the wharf shot (cross time 20 to 25 s)
// sampled: the camera, and every head bone in view (hers, Bram's) on screen. node crossing-r2.mjs <out_dir> [query]
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const require = createRequire("/opt/homebrew/lib/node_modules/");
const { chromium } = require("playwright");
const [OUT, Q = "body=girl"] = process.argv.slice(2), PORT = process.env.PORT ?? 3491;
mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await chromium.launch({ headless: true, args: ["--mute-audio", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
page.on("pageerror", e => console.log("pageerror", e.message.slice(0, 200)));
await page.goto(`http://localhost:${PORT}/lab/island`, { waitUntil: "domcontentloaded", timeout: 300000 });
await page.evaluate(() => { localStorage.clear(); localStorage.setItem("tsi.gift.later", new Date().toISOString().slice(0, 10)); });
await page.goto(`http://localhost:${PORT}/lab/island?arrival=1&${Q}`, { waitUntil: "domcontentloaded", timeout: 300000 });
await page.addStyleTag({ content: "#island-options, [aria-controls='island-options'], nav, nextjs-portal { display: none !important; }" }).catch(() => {});
await page.waitForSelector('[data-testid="reflection-yes"]', { timeout: 420000 });
await sleep(5000);
const name = await page.$('[data-testid="reflection-creator"] input');
if (name) await name.fill("Tester");
await page.$eval('[data-testid="reflection-yes"]', b => b.click());
const sample = () => page.evaluate(() => {
  const st = window.__orbit?.three?.(), trip = window.__arrival?.state?.()?.trip;
  if (!st) return { trip };
  const cam = st.camera, V = cam.position.constructor, heads = [];
  st.scene.traverse(o => { if (o.isBone && o.name === "Head") heads.push(o); });
  const f = v => +v.toFixed(2);
  return { trip, cam: cam.position.toArray().map(f), fov: f(cam.fov), heads: heads.map(h => {
    const p = h.getWorldPosition(new V()), d = p.distanceTo(cam.position), s = p.clone().project(cam);
    return { at: p.toArray().map(f), dist: f(d), screen: [f((s.x + 1) / 2), f((1 - s.y) / 2)] };
  }) };
});
for (let i = 0; i < 400; i++) { const s = await sample(); if (s.trip?.phase === "cross" && s.trip.t > 19.6) break; await sleep(100); }
for (const t of [20.5, 22.5, 24.3]) {
  for (let i = 0; i < 100; i++) { const s = await sample(); if (s.trip?.phase !== "cross" || s.trip.t >= t) break; await sleep(50); }
  await page.screenshot({ path: `${OUT}/wharf-${t}.jpg`, quality: 80 });
  console.log("wharf", t, JSON.stringify(await sample()));
}
await browser.close();
