// Stills of her dressed body on /lab/dress (lane face-hair). Headless Chromium, muted, the browser lock held by the caller.
//   node specs/evidence/face-hair/shoot.mjs <plan.json> <out_dir>
// plan: { query?: extra URL params, body?: "girl"|"boy", size?: "WxH", shots: [{ name, look?: {...}, cam: "front"|...|{pos,at,fov}, face?: {...}, fit?: herDress HER_FACE_FIT over, hairFit?: HER_HAIR over per part id }], fit?, hairFit? }
// One page load per body; each shot swaps the look and camera live (window.__dressLook, __dressCam, __dressFace).
import { createRequire } from "node:module";
import { mkdirSync, readFileSync } from "node:fs";
const require = createRequire("/opt/homebrew/lib/node_modules/");
const { chromium } = require("playwright");
const [PLAN, OUT] = process.argv.slice(2);
const plan = JSON.parse(readFileSync(PLAN, "utf8"));
mkdirSync(OUT, { recursive: true });
const HOST = process.env.HOST ?? "http://localhost:3194";
const CAMS = {
  front: [[0, 1.8, 1.25]], q3r: [[-0.88, 1.82, 0.88]], q3l: [[0.88, 1.82, 0.88]], sider: [[-1.25, 1.8, 0]], sidel: [[1.25, 1.8, 0]],
  above: [[0, 2.55, 1.0]], below: [[0, 1.05, 1.0]], back: [[0, 1.8, -1.25]],
};
const camOf = c => typeof c === "string" ? { pos: CAMS[c][0], at: [0, 1.78, 0], fov: 30 } : c;
const [w, h] = (plan.size ?? "512x512").split("x").map(Number);
const browser = await chromium.launch({ headless: true, args: ["--mute-audio", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const page = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage();
page.on("pageerror", e => console.log("pageerror", e.message.slice(0, 300)));
page.on("console", m => { if (m.type() === "error" && !/Failed to load resource|supabase|401|503|404|ERR_CONNECTION/i.test(m.text())) console.log("console", m.text().slice(0, 300)); });
await page.goto(`${HOST}/lab/dress?body=${plan.body ?? "girl"}${plan.query ? "&" + plan.query : ""}`, { waitUntil: "domcontentloaded", timeout: 600000 });
await page.addStyleTag({ content: "nav, nextjs-portal { display: none !important; }" }).catch(() => {});
await page.waitForFunction(() => window.__dressReady, null, { timeout: 600000 });
await sleep(2500);
let lastLook = null;
for (const s of plan.shots) {
  const look = JSON.stringify(s.look ?? {});
  const hf = JSON.stringify(s.hairFit ?? plan.hairFit ?? null);
  if (look + hf !== lastLook) { await page.evaluate(j => { window.__herHair = JSON.parse(j); }, hf); await page.evaluate(j => window.__dressLook(j), look); lastLook = look + hf; await page.waitForFunction(() => window.__dressReady, null, { timeout: 60000 }); await sleep(s.wait ?? 400);
    const clr = await page.evaluate(() => window.__herClear); if (clr && Object.keys(clr).length) console.log("clear", s.name, JSON.stringify(clr)); }
  await page.evaluate(([c, f, k]) => { window.__dressCam = c; window.__dressFace = f; window.__herFaceFit = k; }, [camOf(s.cam), s.face ?? { eyeFrame: "open" }, s.fit ?? plan.fit ?? null]);
  await sleep(250);
  await page.screenshot({ path: `${OUT}/${s.name}.png` });
}
console.log("shot", plan.shots.length);
await browser.close();
