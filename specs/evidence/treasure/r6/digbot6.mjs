// Headless clip bot for the in-world dig (treasure round 6). Usage: node digbot6.mjs <outDir> [scenario ...]
// Adapted from round 5's digbot.mjs: the same magenta start mark and ffmpeg cut, on /lab/island at a dig spot.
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
  desktop: { viewport: { width: 960, height: 540 }, cam: { yaw: 3.14, pitch: 0.8, zoom: 0.3 }, spot: "14,102", zoom: 0.72 },
  phone: { viewport: { width: 390, height: 844 }, cam: { yaw: 3.14, pitch: 1.05, zoom: 0.3 }, spot: "13,103.35", zoom: 0.72, touch: true },
};
const dig = (page) => page.evaluate(() => (window.__dig ? { ...window.__dig } : null));

async function digIt(page, dev, { pauseAt = null, cps = 7.5 } = {}) {
  let paused = false;
  for (let n = 0; n < 400; n++) {
    const d = await dig(page);
    if (d?.done) return;
    if (pauseAt !== null && !paused && d && d.fill > pauseAt) {
      paused = true; await page.screenshot({ path: shot.next("half") });
      await sleep(1600); await page.screenshot({ path: shot.next("drained") }); continue;
    }
    if (d && d.fill > 0.6 && !shot.times.deep) await page.screenshot({ path: shot.next("deep") });
    const use = page.locator("[data-use]");
    if (dev.touch) await use.tap({ timeout: 2000 }).catch(() => {}); else await use.click({ timeout: 2000 }).catch(() => {});
    await sleep(1000 / cps - 25);
  }
}
async function rise(page) {
  await sleep(650); await page.screenshot({ path: shot.next("rise") });
  await sleep(1700);
}

const shot = { base: "", t0: 0, start: 0, times: {}, next(tag) { this.times[tag] = (Date.now() - this.t0) / 1000 - this.start; return path.join(out, `${this.base}-${tag}.png`); } };

const SCENARIOS = {
  "tr6-dig": { poster: "drained", q: "", play: async (p, dev) => { await digIt(p, dev, { pauseAt: 0.5 }); await rise(p); } },
  "tr6-rise": { poster: "rise", q: "", play: async (p, dev) => { await digIt(p, dev); await rise(p); } },
  "tr6-mark-ring": { poster: "deep", q: "&digmark=ring", play: async (p, dev) => { await digIt(p, dev, { pauseAt: 0.5 }); await rise(p); } },
  "tr6-mark-bar": { poster: "deep", q: "&digmark=bar", play: async (p, dev) => { await digIt(p, dev, { pauseAt: 0.5 }); await rise(p); } },
};

const browser = await chromium.launch({ headless: true, args: ["--mute-audio", "--use-angle=metal", "--ignore-gpu-blocklist"] });
for (const [name, sc] of Object.entries(SCENARIOS)) {
  if (only.length && !only.includes(name)) continue;
  for (const [devName, dev] of Object.entries(DEVICES)) {
    if (process.env.CLIP_DEV && process.env.CLIP_DEV !== devName) continue;
    const ctx = await browser.newContext({ viewport: dev.viewport, deviceScaleFactor: 1, hasTouch: !!dev.touch, isMobile: !!dev.touch, recordVideo: { dir: tmp, size: dev.viewport } });
    await ctx.addInitScript(([look, cam]) => { try {
      localStorage.setItem("tsi.look.v1", look); localStorage.setItem("tsi.hud.full.v1", "true");
      localStorage.setItem("tsi.camera.v1", JSON.stringify({ mouseLook: false, autoFollow: false, sensitivity: 1, invertY: false, ...cam }));
      localStorage.setItem("tsi.held.v1", JSON.stringify({ held: "shovel:shovel-basic", last: null, pins: [], chosen: {} }));
    } catch {} }, [LOOK, dev.cam]);
    const page = await ctx.newPage();
    page.on("pageerror", (e) => console.log("pageerror", e.message.slice(0, 200)));
    const t0 = Date.now();
    shot.base = `${name}-${devName}`;
    await page.goto(`http://localhost:3478/lab/island?at=${dev.spot}&time=day&weather=clear&season=summer&zoom=${dev.zoom}${dev.touch ? "&touch=1" : ""}${sc.q}`, { waitUntil: "domcontentloaded", timeout: 180000 });
    await page.waitForFunction(() => !!window.__move?.sim?.current, null, { timeout: 240000 });
    await page.locator("[data-use]").waitFor({ timeout: 120000 });
    await page.waitForFunction(() => !document.body.innerText.includes("Lighting the lamps"), null, { timeout: 120000 });
    await page.evaluate(() => document.querySelectorAll("nav, nextjs-portal").forEach((e) => e.remove()));
    await sleep(2500);
    // A magenta frame marks the clip's start in the video, which lags real time: the cut is the first frame after it.
    await page.evaluate(() => { const m = document.createElement("div"); m.id = "__mark"; m.style.cssText = "position:fixed;inset:0;z-index:2147483647;background:#f0f"; document.body.append(m); });
    await sleep(500);
    await page.evaluate(() => document.getElementById("__mark").remove());
    const start = (Date.now() - t0) / 1000;
    Object.assign(shot, { t0, start, times: {} });
    await sleep(800);
    let timer; await Promise.race([sc.play(page, dev), new Promise((r) => { timer = setTimeout(() => { console.log(name, devName, "TIMEOUT"); r(); }, 60000); })]); clearTimeout(timer);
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
    const png = path.join(tmp, "poster.png");
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-ss", String(posterAt), "-i", mp4, "-frames:v", "1", png]);
    execFileSync("cwebp", ["-quiet", "-q", "85", png, "-o", path.join(out, `${name}-${devName}-poster.webp`)]);
    fs.renameSync(vid, path.join(tmp, `${name}-${devName}.webm`));
    console.log(name, devName, `cut ${cut.toFixed(2)} poster ${posterAt.toFixed(2)} len ${((Date.now() - t0) / 1000 - start).toFixed(1)} s`, JSON.stringify(shot.times));
  }
}
await browser.close();
