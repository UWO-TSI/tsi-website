// Moderation evidence (specs/lanes/moderation.md): the chat filter, the player card's mute and block, the Blocked and
// muted list, and the moderators' queue, desktop and phone. Two real clients on a local realtime server (DEV_AUTH=1, dev
// tokens, in-memory mutes and blocks through the web bench), the dev web server with the Supabase env blanked (never
// production), headless Chromium, muted, never brought to the front. PNGs land in <out_dir>.
//   node specs/evidence/moderation/shoot.mjs <out_dir>
// Needs: web dev server on HOST (default :3489) started with NEXT_PUBLIC_REALTIME_URL=ws://localhost:2603,
// REALTIME_INTERNAL_URL=http://localhost:2603 and the same REALTIME_INTERNAL_SECRET as the realtime server on :2603,
// and every Supabase, Discord and service key blanked (the bench acts only where no service key is set).
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
const require = createRequire("/opt/homebrew/lib/node_modules/");
const { chromium } = require("playwright");

const [OUT] = process.argv.slice(2);
const HOST = process.env.HOST ?? "http://localhost:3489";
const LOOK = { skin: 3, hair: 2, eyes: "F1.1", mouth: "M1.1", brows: "brow_soft", extras: [], bangs: "bangs_straight", back: "back_bob",
  top: "top_cardigan", bottom: "bottom_trousers", onepiece: null, shoes: "shoes_sneakers", acc: {}, colors: { top_cardigan: 2 } };
const rad = d => (Number(d) * Math.PI) / 180;
/** The realtime server's dev uid for a name (the same one the web bench uses). */
const devUid = name => { const h = createHash("sha256").update(`dev:${name.toLowerCase()}`).digest("hex"); return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`; };
/** The bench keeps mutes in the server's memory: start each pass with none. */
const unmuteBob = () => fetch(`${HOST}/api/world/mutes?member_id=${devUid("Bob")}`, { method: "DELETE", headers: { "x-dev-as": "Alice" } }).catch(() => {});
const browser = await chromium.launch({ headless: true, args: ["--mute-audio", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] });

async function client(query, size) {
  const ctx = await browser.newContext({ viewport: size, deviceScaleFactor: 1, hasTouch: size.width < 600, isMobile: size.width < 600 });
  const page = await ctx.newPage();
  const tag = (query.match(/as=(\w+)/) ?? [, "page"])[1];
  page.on("pageerror", e => console.log(tag, "pageerror", e.message.slice(0, 300)));
  await page.goto(`${HOST}/lab/island`, { waitUntil: "domcontentloaded" });
  await page.evaluate(([l, c]) => {
    localStorage.clear();
    localStorage.setItem("tsi.look.v1", l);
    localStorage.setItem("tsi.welcomed.v1", "1");
    localStorage.setItem("tsi.gift.later", new Date().toISOString().slice(0, 10));
    localStorage.setItem("tsi.camera.v1", JSON.stringify({ yaw: c[0], pitch: c[1], zoom: 1, sensitivity: 1, invertY: false, mouseLook: false, autoFollow: false }));
  }, [JSON.stringify(LOOK), [rad(200), rad(30)]]);
  await page.goto(`${HOST}/lab/island?${query}`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("canvas", { timeout: 300000 });
  await page.waitForFunction(() => !document.querySelector('[role="status"]')?.textContent?.includes("Preparing"), null, { timeout: 300000 }).catch(() => console.log(tag, "still preparing"));
  await page.addStyleTag({ content: "#island-options, [aria-controls='island-options'], nextjs-portal { display: none !important; }" }).catch(() => {});
  return page;
}
const shot = (page, name) => page.screenshot({ path: `${OUT}/${name}.png` }).then(() => console.log("shot", name));
const remotes = page => page.evaluate(() => window.__net?.remotes() ?? []);
async function waitRemote(page, name) {
  await page.waitForFunction(n => (window.__net?.remotes() ?? []).some(r => r.name === n && r.tier !== "hidden"), name, { timeout: 120000 });
}
async function say(page, text) {
  await page.getByRole("application", { name: "Island walking area" }).focus();
  await page.keyboard.press("Enter");
  await page.waitForSelector("[data-chat-open] input", { timeout: 10000 });
  for (const ch of text) { await page.keyboard.type(ch); await page.waitForTimeout(30); }
  await page.keyboard.press("Enter");
  await page.waitForTimeout(900);
}
async function openCard(page, who, touch) {
  const name = new RegExp(`${who}: open their card`);
  for (let attempt = 0; attempt < 4; attempt++) {
    await page.getByRole("application", { name: "Island walking area" }).focus().catch(() => {});
    if (touch) await page.getByRole("button", { name: "Chat", exact: true }).click();
    else await page.keyboard.press("Enter");
    await page.waitForSelector("[data-chat-open]", { timeout: 10000 });
    if (await page.getByRole("button", { name }).first().waitFor({ timeout: 6000 }).then(() => true, () => false)) break;
    console.log("card button not there, retry", attempt);
    await page.screenshot({ path: `${OUT}/debug-retry${attempt}.png` });
    await page.keyboard.press("Escape");
    await page.waitForTimeout(800);
  }
  await page.getByRole("button", { name }).first().click();
  await page.waitForSelector("[data-testid=player-card]", { timeout: 10000 });
  await page.waitForTimeout(400);
}

for (const [label, size] of process.env.ONLY_ADMIN ? [] : [["desktop", { width: 1280, height: 800 }]]) {
  const alice = await client("mp=dev&as=Alice&at=4,-6&at=13:00", size);
  const bob = await client("mp=dev&as=Bob&at=6,-4.5&at=13:00", { width: 1280, height: 800 });
  await waitRemote(alice, "Bob");
  await waitRemote(bob, "Alice");
  await bob.waitForTimeout(1500);
  const p = n => `${label}-${n}`;
  console.log("---", label);
  await unmuteBob();

  // The filter: a masked line goes, contact details are refused.
  await say(bob, "what the f*ck");
  await alice.waitForTimeout(600);
  await shot(alice, p("01-masked-line-seen-by-alice"));
  await say(bob, "email me bob@gmail.com");
  await shot(bob, p("02-contact-details-refused"));
  await bob.keyboard.press("Escape");

  // The card: mute, block and report in one place. Block first (it asks to confirm), then mute.
  const touch = size.width < 600;
  await alice.getByRole("application", { name: "Island walking area" }).focus();
  await openCard(alice, "Bob", touch);
  await shot(alice, p("03-card-mute-block-report"));
  // The same card at phone width (the sheet is responsive; real phone play uses the companion).
  await alice.setViewportSize({ width: 390, height: 844 });
  await alice.waitForTimeout(700);
  await shot(alice, "phone-03-card-mute-block-report");
  await alice.setViewportSize(size);
  await alice.waitForTimeout(500);
  await alice.getByRole("button", { name: /^Block/ }).click();
  await alice.waitForTimeout(500);
  await shot(alice, p("04-block-confirm"));
  await alice.getByRole("button", { name: /^Not now/ }).click();
  await alice.waitForTimeout(400);
  await alice.getByRole("button", { name: /^Mute/ }).click();
  await alice.waitForTimeout(900);
  await shot(alice, p("05-card-after-mute-unmute-offered"));
  await alice.keyboard.press("Escape");
  await alice.keyboard.press("Escape");

  // Bob talks; Alice no longer gets his lines. Bob still sees his own line.
  await bob.waitForTimeout(1600);
  await say(bob, "can anyone hear me?");
  await alice.waitForTimeout(800);
  await shot(alice, p("06-muted-bobs-line-not-shown"));
  await shot(bob, p("07-bob-sees-his-own-line"));

  // The list: blocked and muted players, each undoable. Friends is in the Esc menu.
  await alice.getByRole("application", { name: "Island walking area" }).focus().catch(() => {});
  await alice.keyboard.press("Escape");
  await alice.waitForTimeout(600);
  await alice.getByRole("button", { name: /Friends/ }).first().click({ timeout: 8000 }).catch(() => console.log("no friends button"));
  await alice.waitForSelector("[data-testid=friends-sheet]", { timeout: 10000 }).catch(() => console.log("no friends sheet"));
  await alice.getByRole("tab", { name: /Blocked and muted/ }).click().catch(() => console.log("no tab"));
  await alice.waitForFunction(() => !document.querySelector("[data-testid=friends-sheet]")?.textContent?.includes("Loading"), null, { timeout: 60000 }).catch(() => console.log("list still loading"));
  await alice.waitForTimeout(500);
  await shot(alice, p("08-blocked-and-muted-list"));
  await alice.setViewportSize({ width: 390, height: 844 });
  await alice.waitForTimeout(700);
  await shot(alice, "phone-08-blocked-and-muted-list");
  console.log(label, "remotes", JSON.stringify((await remotes(alice)).map(r => [r.name, r.tier])));
  for (const pg of [alice, bob]) await pg.context().close();
}

// The moderators' queue: the page on mocked API answers (real sign-in needs Supabase). World names only.
const QUEUE = {
  ok: true,
  letters: [], chat: [], names: [],
  world: [
    { id: "r1", reason: "Rude or mean", created_at: new Date(Date.now() - 600_000).toISOString(), shard: 1, room_id: "x",
      line: { id: "l1", body: "you are all a bunch of ******* idiots", area: "village", created_at: new Date(Date.now() - 700_000).toISOString(), hidden: false },
      context: [{ id: "c1", member_id: "m1", world_name: "Maple", area: "village", body: "anyone fishing?", created_at: "" }, { id: "l1", member_id: "m2", world_name: "Birch", area: "village", body: "you are all a bunch of ******* idiots", created_at: "" }],
      target: { id: "m2", name: "Birch", world_name: "Birch", muted_until: null, removed_until: null }, reporter: { id: "m1", name: "Maple", world_name: "Maple", muted_until: null, removed_until: null } },
    { id: "r2", reason: "Something unsafe", created_at: new Date(Date.now() - 3_600_000).toISOString(), shard: null, room_id: null, line: null, context: [],
      target: { id: "m3", name: "Islander 7f3a", world_name: null, muted_until: new Date(Date.now() + 86_400_000).toISOString(), removed_until: null }, reporter: { id: "m1", name: "Maple", world_name: "Maple", muted_until: null, removed_until: null } },
  ],
  muted: [{ id: "m3", name: "Islander 7f3a", world_name: null, muted_until: new Date(Date.now() + 86_400_000).toISOString(), removed_until: null }],
  removed: [{ id: "m4", name: "Cedar", world_name: "Cedar", muted_until: null, removed_until: new Date(Date.now() + 6 * 86_400_000).toISOString() }],
  log: [{ id: 1, action: "remove_mute", item_kind: "world_chat", item_id: "r0", excerpt: "spam spam", created_at: new Date(Date.now() - 7_200_000).toISOString(), actor: { id: "mod", name: "Fern", world_name: "Fern", muted_until: null, removed_until: null }, target: { id: "m3", name: "Islander 7f3a", world_name: null, muted_until: null, removed_until: null } }],
};
for (const [label, size] of [["desktop", { width: 1280, height: 1100 }], ["phone", { width: 390, height: 1400 }]]) {
  const ctx = await browser.newContext({ viewport: size, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.route("**/api/profile", r => r.fulfill({ json: { profile: { id: "mod", tier: 2 } } }));
  await page.route("**/api/admin/moderation", r => (r.request().method() === "GET" ? r.fulfill({ json: QUEUE }) : r.fulfill({ json: { ok: true } })));
  await page.goto(`${HOST}/student/dashboard/admin/moderation`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("[data-testid=world-reports]", { timeout: 60000 }).catch(() => console.log("queue not shown"));
  await page.waitForTimeout(2500);
  console.log("page text:", (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, " ").slice(0, 400));
  await page.screenshot({ path: `${OUT}/${label}-09-moderation-queue.png`, fullPage: true });
  console.log("shot", `${label}-09-moderation-queue`);
  await ctx.close();
}
await browser.close();
