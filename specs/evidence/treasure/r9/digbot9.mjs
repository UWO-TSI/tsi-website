// Headless clip bot for the in-world dig (treasure merge pass, round 9: the dig on today's island, and a ground tap during a dig that must not walk you off). Usage: node digbot9.mjs <outDir> [scenario ...]
// Round 7's digbot7.mjs: the first click is the use prompt, every click after it is on the world (the prompt hides
// while digging). The server's roll is mocked per scenario (POST /api/collections harvest), the shovel is the held one.
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
const require = createRequire("/opt/homebrew/lib/node_modules/");
const { chromium } = require("playwright");

const out = process.argv[2];
const only = process.argv.slice(3);
const tmp = path.join(path.dirname(new URL(import.meta.url).pathname), "vid");
fs.mkdirSync(out, { recursive: true }); fs.mkdirSync(tmp, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const LOOK = JSON.stringify({ skin: 3, hair: 2, eyes: "F1.1", mouth: "M1.1", brows: "brow_soft", extras: [], bangs: "bangs_curtain", back: "back_bob", top: "top_hoodie", bottom: "bottom_joggers", onepiece: null, shoes: "shoes_sneakers", acc: {}, colors: {} });
const DEVICES = {
  desktop: { viewport: { width: 960, height: 540 }, cam: { yaw: 3.14, pitch: 0.95, zoom: 0.3 }, spot: "14.1,102.5" },
  phone: { viewport: { width: 390, height: 844 }, cam: { yaw: 3.14, pitch: 1.05, zoom: 0.3 }, spot: "13.3,103.1", touch: true },
};
const got = (page) => page.evaluate(() => !!window.__got);
const useShown = (page) => page.locator("[data-use]").isVisible().catch(() => false);
// The first click on the use prompt, then on the world (up in the sky, clear of the HUD) until the find comes up.
async function digIt(page, dev, { shots = {}, pauseAfter = null, cps = 7.5, tap = null } = {}) {
  const { width, height } = dev.viewport;
  for (let n = 1; n <= 120; n++) {
    if (await got(page)) { shot.clicks = n - 1; return; }
    if (n === 1) {
      const use = page.locator("[data-use]");
      if (dev.touch) await use.tap({ timeout: 2000 }); else await use.click({ timeout: 2000 });
    } else if (dev.touch) await page.touchscreen.tap(...(tap ?? [width * 0.5, height * 0.22]));
    else await page.mouse.click(width * 0.5, height * 0.2);
    if (n === 1) shot.useAfterFirst = await useShown(page);
    if (shots[n]) { await sleep(250); await snap(page, shots[n]); continue; }
    if (n === pauseAfter) { await sleep(150); await snap(page, "half"); await sleep(1700); await snap(page, "drained"); continue; }
    await sleep(1000 / cps - 25);
  }
}
async function snap(page, tag) { await page.screenshot({ path: shot.next(tag) }); }
// The reward event comes 2.06 s after the find leaves its pit: the full pit just before, the rise and float after.
async function rise() {
  const t = (Date.now() - shot.t0) / 1000 - shot.start;
  shot.frames.full = t - 2.06 - 0.12; shot.frames.rise = t - 2.06 + 0.4; shot.frames.float = t - 2.06 + 1.1;
  await sleep(1500);
}
const shot = { base: "", t0: 0, start: 0, times: {}, frames: {}, clicks: 0, useAfterFirst: null, next(tag) { this.times[tag] = (Date.now() - this.t0) / 1000 - this.start; return path.join(out, `${this.base}-${tag}.png`); } };

const SAND = { common: "find_sea_glass", rare: "find_ammonite" };
const pos = (p) => p.evaluate(() => { const s = window.__move.sim.current.state; return [s.x, s.z]; });
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
// A ground tap beside the avatar: the control walks (no dig), the same tap during the dig must not.
async function stay(p, dev) {
  // Open sand beside the avatar, clear of the HUD (the minimap, the chip, the stick and the buttons).
  const at = [300, 470];
  const home = await pos(p);
  await p.touchscreen.tap(...at); await sleep(1800);
  const walked = dist(home, await pos(p));
  await p.evaluate(([x, z]) => window.__move.teleport(x, z, 0), home); await sleep(800);
  const start = await pos(p);
  await snap(p, "before");
  await digIt(p, dev, { tap: at, shots: { 1: "after", 9: "digging" } });
  await rise();
  shot.stay = { tapAt: at, controlWalked: +walked.toFixed(2), digDrift: +dist(start, await pos(p)).toFixed(2), clicks: shot.clicks };
  console.log("STAY", JSON.stringify(shot.stay));
}
const SCENARIOS = {
  "tr9-stay": { find: SAND.common, shovel: "shovel-basic", zoom: 0.72, poster: "digging", devices: ["phone"], play: stay },
  "tr8-prompt": { find: SAND.common, shovel: "shovel-basic", zoom: 0.72, poster: "after", devices: ["desktop", "phone"],
    play: async (p, dev) => { await sleep(400); await snap(p, "before"); await digIt(p, dev, { shots: { 1: "after", 9: "digging" } }); await rise(); } },
  "tr8-common": { find: SAND.common, shovel: "shovel-basic", zoom: 0.55, poster: "ten", devices: ["desktop"],
    play: async (p, dev) => { await digIt(p, dev, { shots: { 10: "ten" } }); await rise(); } },
  "tr8-rare": { find: SAND.rare, shovel: "shovel-basic", zoom: 0.55, poster: "ten", devices: ["desktop"],
    play: async (p, dev) => { await digIt(p, dev, { shots: { 10: "ten" } }); await rise(); } },
  "tr8-tier1": { find: SAND.rare, shovel: "shovel-basic", zoom: 0.55, poster: "half", devices: ["desktop"],
    play: async (p, dev) => { await digIt(p, dev, { pauseAfter: 8 }); await rise(); } },
  "tr8-tier5": { find: SAND.rare, shovel: "shovel-gold", zoom: 0.55, poster: "half", devices: ["desktop"],
    play: async (p, dev) => { await digIt(p, dev, { pauseAfter: 8 }); await rise(); } },
};

const browser = await chromium.launch({ headless: true, args: ["--mute-audio", "--use-angle=metal", "--ignore-gpu-blocklist"] });
for (const [name, sc] of Object.entries(SCENARIOS)) {
  if (only.length && !only.includes(name)) continue;
  for (const devName of sc.devices) {
    const dev = DEVICES[devName];
    if (process.env.CLIP_DEV && process.env.CLIP_DEV !== devName) continue;
    const ctx = await browser.newContext({ viewport: dev.viewport, deviceScaleFactor: 1, hasTouch: !!dev.touch, isMobile: !!dev.touch, recordVideo: { dir: tmp, size: dev.viewport } });
    await ctx.route("**/api/collections", async (route) => {
      const req = route.request();
      const body = req.method() === "POST" ? JSON.parse(req.postData() || "{}") : {};
      if (body.action !== "harvest") return route.fallback();
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ catch: { item_key: sc.find, size_cm: 6, total_collected: 1, recipe: null } }) });
    });
    // A better shovel is owned only through the inventory (signed out has the starter): mock it.
    if (sc.shovel !== "shovel-basic") await ctx.route("**/api/economy/inventory", (route) => route.fulfill({ status: 200, contentType: "application/json",
      body: JSON.stringify({ ok: true, inventory: { groups: { tools: [{ id: "t1", qty: 1, equipped: false, item: { id: "i1", slug: sc.shovel, catalogue_ref: null, name: "Shovel", kind: "tool" } }] } } }) }));
    await ctx.addInitScript(([look, cam, shovel]) => { try {
      localStorage.setItem("tsi.look.v1", look); localStorage.setItem("tsi.hud.full.v1", "true");
      localStorage.setItem("tsi.camera.v1", JSON.stringify({ mouseLook: false, autoFollow: false, sensitivity: 1, invertY: false, ...cam }));
      localStorage.setItem("tsi.held.v1", JSON.stringify({ held: `shovel:${shovel}`, last: null, pins: [], chosen: {} }));
    } catch {}
    for (const e of ["tsi:peaceful-got", "tsi:dig-purse"]) window.addEventListener(e, () => { window.__got = true; }); }, [LOOK, dev.cam, sc.shovel]);
    const page = await ctx.newPage();
    page.on("pageerror", (e) => console.log("pageerror", e.message.slice(0, 200)));
    const t0 = Date.now();
    shot.base = `${name}-${devName}`;
    await page.goto(`http://localhost:3478/lab/island?at=${dev.spot}&time=day&weather=clear&season=summer&zoom=${sc.zoom}${dev.touch ? "&touch=1" : ""}`, { waitUntil: "domcontentloaded", timeout: 180000 });
    await page.waitForFunction(() => !!window.__move?.sim?.current, null, { timeout: 240000 });
    await page.locator("[data-use]").waitFor({ timeout: 120000 });
    await page.waitForFunction(() => !document.body.innerText.includes("Lighting the lamps"), null, { timeout: 120000 });
    await page.evaluate(() => document.querySelectorAll("nav, nextjs-portal").forEach((e) => e.remove()));
    const useText = await page.locator("[data-use]").innerText().catch(() => "");
    await sleep(2500);
    // A magenta frame marks the clip's start in the video, which lags real time: the cut is the first frame after it.
    await page.evaluate(() => { const m = document.createElement("div"); m.id = "__mark"; m.style.cssText = "position:fixed;inset:0;z-index:2147483647;background:#f0f"; document.body.append(m); });
    await sleep(500);
    await page.evaluate(() => document.getElementById("__mark").remove());
    const start = (Date.now() - t0) / 1000;
    Object.assign(shot, { t0, start, times: {}, frames: {}, clicks: 0, useAfterFirst: null });
    await sleep(800);
    let timer; await Promise.race([sc.play(page, dev), new Promise((r) => { timer = setTimeout(() => { console.log(name, devName, "TIMEOUT"); r(); }, 70000); })]); clearTimeout(timer);
    await page.screenshot({ path: shot.next("card") });
    await sleep(1200);
    const posterAt = shot.times[sc.poster] ?? 0.5;
    const vid = await page.video().path();
    await ctx.close();
    const mp4 = path.join(out, `${name}-${devName}.mp4`);
    const stats = execFileSync("ffmpeg", ["-i", vid, "-vf", "signalstats,metadata=print:file=-", "-f", "null", "-"], { stdio: ["ignore", "pipe", "ignore"], maxBuffer: 1 << 28 }).toString();
    let cut = null;
    for (const f of stats.split("frame:").slice(1)) {
      const t = Number(f.match(/pts_time:([\d.]+)/)[1]), u = Number(f.match(/UAVG=([\d.]+)/)[1]), v = Number(f.match(/VAVG=([\d.]+)/)[1]);
      if (u > 170 && v > 170) cut = t + 0.08;
    }
    if (cut === null) throw new Error(`${name} ${devName}: no start mark in the video`);
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", vid, "-ss", String(cut), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "26", "-preset", "slow", "-movflags", "+faststart", "-an", mp4]);
    for (const [tag, at] of Object.entries(shot.frames)) execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-ss", String(Math.max(0, at)), "-i", mp4, "-frames:v", "1", path.join(out, `${name}-${devName}-${tag}.png`)]);
    const png = path.join(tmp, "poster.png");
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-ss", String(posterAt), "-i", mp4, "-frames:v", "1", png]);
    execFileSync("cwebp", ["-quiet", "-q", "85", png, "-o", path.join(out, `${name}-${devName}-poster.webp`)]);
    fs.renameSync(vid, path.join(tmp, `${name}-${devName}.webm`));
    console.log(name, devName, `prompt "${useText}" shown after first click: ${shot.useAfterFirst}; clicks ${shot.clicks}; cut ${cut.toFixed(2)} len ${((Date.now() - t0) / 1000 - start).toFixed(1)} s`, JSON.stringify(shot.times), JSON.stringify(shot.frames));
  }
}
await browser.close();
