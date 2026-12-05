// The moderation flow end to end (specs/lanes/moderation.md, launch blocker 4): two players on a real island server
// (dev tokens, in-memory cards), the web app's own route handlers (report, admin queue, moderate, mutes, blocks) run
// against in-memory stand-ins for the database tables, and every moderator or player action reaching the island through
// the real signed /internal calls (web/lib/server/realtimeNotify), so each effect is checked LIVE, with no rejoin.
//
// Stand-ins: the world store is lib/world/memoryStore, the admin queue's tables are the small query builder below (the
// same one app/api/admin/moderation/route.test.ts uses), and Discord is a fetch stub. Nothing here touches Supabase or
// production. Set MOD_EVIDENCE_DIR to write the sample Discord payload next to the run's log.
import { mkdirSync, writeFileSync } from "node:fs";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { boot, type ColyseusTestServer } from "@colyseus/testing";
import { Client, type Room as SdkRoom } from "@colyseus/sdk";
import * as N from "@net/protocol";
import { createApp } from "../src/app.config";
import { devCard } from "../src/auth/card";
import { devUid } from "../src/auth/verify";
import { parseEnv } from "../src/env";
import { createWorld } from "../src/world";

type Row = Record<string, unknown>;
const PORT = 2601;
const WS = `ws://127.0.0.1:${PORT}`;
const SECRET = "test-internal-secret-0123456789abcdefghij";
const DAY = 86_400_000;
const WEBHOOK = "https://discord.example/api/webhooks/000/not-a-real-token";

// ── The web app's database, in memory ───────────────────────────────

const db = vi.hoisted(() => ({ ctx: null as unknown, tables: {} as Record<string, Row[]>, world: null as unknown }));

vi.mock("@/lib/server/memberContext", async (original) => ({
  ...(await original<typeof import("@/lib/server/memberContext")>()),
  memberContext: async () => db.ctx,
  withStore: async (make: (d: unknown) => unknown) => ({ ...(db.ctx as object), store: make((db.ctx as { db: unknown }).db) }),
}));
// The world routes' store: the in-memory one, sharing this test's tables.
vi.mock("@/lib/world/supabaseStore", () => ({ supabaseWorldStore: () => (db.world as { store: unknown }).store }));

import { GET as queueGet, POST as queuePost } from "@/app/api/admin/moderation/route";
import { POST as moderate } from "@/app/api/identity/moderate/route";
import { POST as reportRoute } from "@/app/api/world/report/route";
import { POST as muteRoute, DELETE as unmuteRoute } from "@/app/api/world/mutes/route";
import { POST as blockRoute, DELETE as unblockRoute } from "@/app/api/world/blocks/route";
import { memoryWorldStore } from "@/lib/world/memoryStore";
import { resetDiscordWarning } from "@/lib/server/discordReports";

/** Enough of Supabase's query builder for the queue and the moderation routes. */
function from(table: string) {
  const rows = (db.tables[table] ??= []);
  const tests: ((r: Row) => boolean)[] = [];
  let patch: Row | null = null;
  const hit = () => rows.filter((r) => tests.every((t) => t(r)));
  const b = {
    select: () => b,
    eq: (c: string, v: unknown) => (tests.push((r) => r[c] === v), b),
    gt: (c: string, v: string) => (tests.push((r) => typeof r[c] === "string" && (r[c] as string) > v), b),
    in: (c: string, vs: unknown[]) => (tests.push((r) => vs.includes(r[c])), b),
    order: () => b,
    limit: () => b,
    maybeSingle: async () => ({ data: hit()[0] ?? null, error: null }),
    update: (p: Row) => ((patch = p), b),
    upsert: async (row: Row) => {
      const at = rows.findIndex((r) => r.member_id === row.member_id);
      if (at >= 0) Object.assign(rows[at], row);
      else rows.push(row);
      return { error: null };
    },
    insert: async (row: Row) => (rows.push({ id: rows.length + 1, created_at: new Date().toISOString(), ...row }), { error: null }),
    then: (resolve: (v: { data: Row[]; error: null }) => void) => {
      const matched = hit();
      if (patch) matched.forEach((r) => Object.assign(r, patch));
      resolve({ data: matched.map((r) => ({ ...r })), error: null });
    },
  };
  return b;
}
/** realtime_sanction (20261003190000): remove sets removed_until and writes the audit row; restore clears it. */
async function rpc(name: string, a: { p_actor: string; p_member: string; p_action: string; p_days: number | null }) {
  if (name !== "realtime_sanction") throw new Error(`unexpected rpc ${name}`);
  const removed_until = a.p_action === "remove" ? new Date(Date.now() + (a.p_days ?? 7) * DAY).toISOString() : null;
  const ident = (db.tables.member_identity ??= []);
  const at = ident.findIndex((r) => r.member_id === a.p_member);
  if (at >= 0) ident[at].removed_until = removed_until;
  else ident.push({ member_id: a.p_member, removed_until });
  (db.tables.moderation_log ??= []).push({ id: db.tables.moderation_log.length + 1, actor_id: a.p_actor, action: a.p_action === "remove" ? "remove_world" : "restore_world", item_kind: "member", target_id: a.p_member, created_at: new Date().toISOString() });
  return { data: { removed_until }, error: null };
}

// ── The island ──────────────────────────────────────────────────────

const wire = vi.hoisted(() => ({ discord: [] as { url: string; body: Record<string, unknown> }[], real: globalThis.fetch }));
const rooms: SdkRoom[] = [];
let colyseus: ColyseusTestServer;
let m: ReturnType<typeof memoryWorldStore>;

const world = createWorld({
  writeChat: async () => {},
  // What the join reads from world_blocks and world_mutes: the same in-memory rows the routes write.
  loadBlocks: async (uid) => ({
    blocks: m.blocks.filter((b) => b.blocker === uid).map((b) => b.blocked),
    blockedBy: m.blocks.filter((b) => b.blocked === uid).map((b) => b.blocker),
    mutes: m.mutes.filter((x) => x.muter === uid).map((x) => x.muted),
  }),
  loadFriends: async () => [],
  pollSanctions: async () => [],
  log: () => {},
});

const log: string[] = [];
const step = (s: string) => (log.push(s), process.stdout.write(`  ▸ ${s}\n`));

beforeAll(async () => {
  process.env.REALTIME_INTERNAL_URL = `http://127.0.0.1:${PORT}`;
  process.env.REALTIME_INTERNAL_SECRET = SECRET;
  process.env.DISCORD_REPORTS_WEBHOOK_URL = WEBHOOK;
  // Discord is a stub; every other request (the signed calls to the island) is real.
  globalThis.fetch = (async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url.startsWith("https://discord.example/")) {
      wire.discord.push({ url, body: JSON.parse(String(init?.body)) });
      return new Response(null, { status: 204 });
    }
    return wire.real(input, init);
  }) as typeof fetch;
  colyseus = await boot(
    createApp({
      env: parseEnv({ NODE_ENV: "test", DEV_AUTH: "1", REALTIME_INTERNAL_SECRET: SECRET }),
      world,
      kickForMovement: true,
      graceS: { desktop: 1, phone: 5 },
      log: () => {},
      // The card as the database would give it: a 30-day-old member, with any sanction the moderators set.
      loadCard: async (identity) => {
        const row = (db.tables.member_identity ?? []).find((r) => r.member_id === identity.uid);
        return {
          ...devCard(identity),
          badge: "member",
          created_at: new Date(Date.now() - 30 * DAY).toISOString(),
          muted_until: (row?.muted_until as string | null | undefined) ?? null,
          removed_until: (row?.removed_until as string | null | undefined) ?? null,
        };
      },
    }),
    PORT,
  );
});
afterEach(async () => {
  for (const r of rooms.splice(0)) r.reconnection.enabled = false;
  await colyseus.cleanup();
});
afterAll(async () => {
  globalThis.fetch = wire.real;
  await world.chatLog.stop();
  await colyseus?.shutdown();
});

// ── helpers ─────────────────────────────────────────────────────────

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function until(cond: () => boolean, what: string, ms = 4000) {
  const end = Date.now() + ms;
  while (!cond()) {
    if (Date.now() > end) throw new Error(`timed out waiting for ${what}`);
    await sleep(10);
  }
}
type Player = { room: SdkRoom; name: string; uid: string; lines: N.ChatLine[]; sys: N.SysMessage[]; code: number };
async function join(name: string): Promise<Player> {
  const c = new Client(WS);
  c.auth.token = `dev:${name}`;
  const room = await c.joinOrCreate(N.ROOM_NAME, { v: N.PROTOCOL, area: 0, mobile: false, showClass: true });
  rooms.push(room);
  room.reconnection.minUptime = 0;
  const p: Player = { room, name, uid: devUid(name), lines: [], sys: [], code: 0 };
  room.onMessage(N.MSG.line, (x) => p.lines.push(N.parseChatLine(x)!));
  room.onMessage(N.MSG.sys, (x) => p.sys.push(N.parseSys(x)!));
  room.onMessage(N.MSG.event, () => {});
  room.onMessage(N.MSG.pong, () => {});
  room.onLeave((code) => (p.code = code));
  await room.waitForInitialState();
  return p;
}
const say = (p: Player, text: string) => p.room.send(N.MSG.chat, { text });
const texts = (p: Player) => p.lines.map((l) => l.text);
const refused = (p: Player) => p.sys.filter((s) => s.kind === "refused").at(-1) as { reason: string; text: string } | undefined;

const as = (p: { uid: string } | string, tier = 5) => {
  db.ctx = { userId: typeof p === "string" ? p : p.uid, tier, now: new Date(), db: { from, rpc } };
};
const json = (path: string, method: string, body?: unknown) => new Request(`http://localhost${path}`, { method, body: body === undefined ? undefined : JSON.stringify(body) });
const MOD = "00000000-0000-4000-8000-0000000000d0";

// ── the run ─────────────────────────────────────────────────────────

describe("moderation, end to end", () => {
  it("report a line and a player, see them in the queue, mute, remove and restore, and mute and block as a player: each live on the island", { timeout: 60_000 }, async () => {
    resetDiscordWarning();
    m = memoryWorldStore();
    db.world = m;
    db.tables = {
      world_chat_messages: [], world_reports: [], moderation_log: [], identity_reports: [], letters: [], study_chat_messages: [],
      // Real names live in profiles. The moderators' queue must never read them.
      profiles: [{ id: devUid("alice"), display_name: "Alice Realname" }, { id: devUid("bob"), display_name: "Bob Realname" }],
      member_identity: [{ member_id: devUid("alice"), world_name: "alice" }, { member_id: devUid("bob"), world_name: "bob" }, { member_id: devUid("carol"), world_name: "carol" }],
    };
    for (const n of ["alice", "bob", "carol"]) m.member(devUid(n), n);

    step("1. Three players join the island: alice (the reporter), bob (the offender) and carol (a bystander).");
    const alice = await join("alice");
    const bob = await join("bob");
    const carol = await join("carol");

    step("2. Bob chats. A normal line goes to everyone. A swear word is masked, and the line still goes. An email and a phone number are refused with a notice.");
    say(bob, "hello everyone");
    await until(() => [alice, bob, carol].every((p) => p.lines.length === 1), "hello");
    await sleep(N.CHAT.gapMs);
    say(bob, "you are all a bunch of f*cking idiots");
    await until(() => carol.lines.length === 2, "the masked line");
    expect(texts(carol)[1]).toMatch(/^you are all a bunch of \*+ idiots$/);
    expect(texts(carol)[1]).not.toMatch(/f\*cking/);
    step(`   everyone saw: "${texts(carol)[1]}"`);
    await sleep(N.CHAT.gapMs);
    say(bob, "email me at bob@gmail.com or call 416-555-0199");
    await until(() => refused(bob) !== undefined, "the contact notice");
    expect(refused(bob)).toMatchObject({ reason: "filtered", text: expect.stringMatching(/emails, phone numbers/) });
    expect(carol.lines).toHaveLength(2);
    step(`   bob was told: "${refused(bob)!.text}" and nobody else saw that line.`);

    step("3. The island's chat log reaches the database (here: the world store).");
    for (const l of carol.lines) m.say({ id: l.id, member_id: l.uid, body: l.text, created_at: new Date().toISOString(), world_name: l.name, area: N.AREAS[l.area] ?? "village", room_id: alice.room.roomId });
    db.tables.world_chat_messages.push(...m.lines.map((l) => ({ ...l })));

    step("4. Alice reports bob's masked line, then reports bob as a player. A second report of the same player is not a new one.");
    const badLine = carol.lines[1];
    as(alice);
    expect((await reportRoute(json("/api/world/report", "POST", { line_id: badLine.id, reason: "Rude or mean" }))).status).toBe(200);
    expect((await reportRoute(json("/api/world/report", "POST", { member_id: bob.uid, room_id: alice.room.roomId, reason: "Something unsafe" }))).status).toBe(200);
    expect((await reportRoute(json("/api/world/report", "POST", { member_id: bob.uid, room_id: alice.room.roomId, reason: "Something unsafe" }))).status).toBe(200);
    expect(m.reports).toHaveLength(2);
    step(`   saved ${m.reports.length} reports (the repeat was folded into the open one).`);

    step("5. Each new report is posted to the Discord channel: world names and ids, the line, its context and a link to the queue.");
    expect(wire.discord).toHaveLength(2);
    const first = wire.discord[0];
    expect(first.url).toBe(WEBHOOK);
    const embed = (first.body.embeds as { title: string; url: string; fields: { name: string; value: string }[] }[])[0];
    expect(embed.title).toBe("Report: a chat line");
    expect(embed.url).toBe("https://play.tethos.ca/student/dashboard/admin/moderation");
    expect(embed.fields.find((f) => f.name === "Reported")!.value).toContain("bob");
    expect(embed.fields.find((f) => f.name === "Reported by")!.value).toContain("alice");
    expect(JSON.stringify(wire.discord)).not.toMatch(/Realname|@gmail/);
    expect((wire.discord[1].body.embeds as { title: string }[])[0].title).toBe("Report: a player");
    if (process.env.MOD_EVIDENCE_DIR) {
      mkdirSync(process.env.MOD_EVIDENCE_DIR, { recursive: true });
      writeFileSync(`${process.env.MOD_EVIDENCE_DIR}/discord-payload-sample.json`, JSON.stringify({ posted_to: "DISCORD_REPORTS_WEBHOOK_URL (never committed)", line_report: first.body, player_report: wire.discord[1].body }, null, 2) + "\n");
    }

    step("6. A moderator (T2) opens the queue: both reports are there, by world name, with the room's context. No real names.");
    db.tables.world_reports.push(...m.reports.map((r) => ({ ...r })));
    as(MOD, 2);
    const queue = (await (await queueGet()).json()) as { ok: boolean; world: { id: string; reason: string; line: { body: string } | null; context: unknown[]; target: { name: string }; reporter: { name: string } }[] };
    expect(queue.ok).toBe(true);
    expect(queue.world).toHaveLength(2);
    expect(queue.world.map((r) => r.reason).sort()).toEqual(["Rude or mean", "Something unsafe"]);
    const lineReport = queue.world.find((r) => r.line)!;
    expect(lineReport).toMatchObject({ target: { name: "bob" }, reporter: { name: "alice" }, line: { body: expect.stringMatching(/idiots/) } });
    expect(lineReport.context.length).toBeGreaterThanOrEqual(2);
    expect(JSON.stringify(queue)).not.toMatch(/Realname/);
    step(`   queue shows ${queue.world.length} open reports: ${queue.world.map((r) => `${r.target.name} / "${r.reason}"`).join(", ")}.`);

    step("7. The moderator hides the line and mutes bob for 7 days. Bob's very next line is refused, live, with no rejoin.");
    expect((await queuePost(json("/api/admin/moderation", "POST", { kind: "world", id: lineReport.id, action: "remove_mute" }))).status).toBe(200);
    const bobRow = db.tables.member_identity.find((r) => r.member_id === bob.uid)!;
    expect(Date.parse(bobRow.muted_until as string) - Date.now()).toBeGreaterThan(6.9 * DAY);
    expect(db.tables.world_chat_messages.find((l) => l.id === badLine.id)).toMatchObject({ hidden: true });
    await sleep(N.CHAT.gapMs);
    bob.sys.length = 0;
    say(bob, "I am still here");
    await until(() => refused(bob) !== undefined, "the muted notice");
    expect(refused(bob)).toMatchObject({ reason: "muted", text: expect.stringMatching(/^You can't chat until /) });
    expect(carol.lines).toHaveLength(2);
    step(`   bob was told: "${refused(bob)!.text}"`);

    step("8. The moderator lifts the mute: bob can talk again at once.");
    expect((await moderate(json("/api/identity/moderate", "POST", { member_id: bob.uid, action: "unmute" }))).status).toBe(200);
    await sleep(N.CHAT.gapMs);
    say(bob, "sorry about that");
    await until(() => carol.lines.length === 3, "bob talks again");
    step(`   carol heard: "${texts(carol)[2]}"`);

    step("9. The moderator removes bob from the island for 7 days (a ban): his connection closes live, and his rejoin is refused.");
    const removed = await moderate(json("/api/identity/moderate", "POST", { member_id: bob.uid, action: "remove", days: 7 }));
    expect(removed.status).toBe(200);
    expect(await removed.json()).toMatchObject({ ok: true, moderation: { action: "remove", realtime: "applied" } });
    await until(() => bob.code !== 0, "bob's connection to close", 3000);
    expect(bob.code).toBe(N.CLOSE.removed);
    step(`   bob's connection closed with ${bob.code} (removed).`);
    const again = new Client(WS);
    again.auth.token = "dev:bob";
    await expect(again.joinOrCreate(N.ROOM_NAME, { v: N.PROTOCOL, area: 0, mobile: false, showClass: true })).rejects.toMatchObject({ code: N.CLOSE.removed });
    step("   his rejoin was refused.");

    step("10. The queue lists bob as off the island; the moderator lets him back and he can join again.");
    const after = (await (await queueGet()).json()) as { removed: { name: string }[]; log: { action: string }[] };
    expect(after.removed.map((w) => w.name)).toEqual(["bob"]);
    expect(after.log.map((e) => e.action)).toEqual(expect.arrayContaining(["remove_mute", "unmute", "remove_world"]));
    expect((await moderate(json("/api/identity/moderate", "POST", { member_id: bob.uid, action: "restore" }))).status).toBe(200);
    const bob2 = await join("bob");
    await sleep(N.CHAT.gapMs);
    step("   bob is back on the island.");

    step("11. Player mute: alice mutes bob with one tap. Bob's lines no longer reach her, live, but carol still hears them. Bob is not told.");
    as(alice);
    expect(await (await muteRoute(json("/api/world/mutes", "POST", { member_id: bob.uid }))).json()).toMatchObject({ ok: true, realtime: "applied", mutes: [{ member_id: bob.uid, world_name: "bob" }] });
    const aliceBefore = alice.lines.length, carolBefore = carol.lines.length;
    say(bob2, "can anyone hear me");
    await until(() => carol.lines.length === carolBefore + 1, "carol hears bob");
    await sleep(300);
    expect(alice.lines).toHaveLength(aliceBefore);
    expect(bob2.lines.at(-1)!.text).toBe("can anyone hear me");
    step("   carol heard bob; alice did not; bob saw his own line as usual.");

    step("12. The mute is saved: alice leaves and comes back, and still doesn't hear bob.");
    alice.room.reconnection.enabled = false;
    await alice.room.leave();
    const alice2 = await join("alice");
    await sleep(N.CHAT.gapMs);
    say(bob2, "still nothing?");
    await until(() => carol.lines.at(-1)!.text === "still nothing?", "carol hears the second line");
    await sleep(300);
    expect(alice2.lines).toEqual([]);
    step("   after a rejoin alice still hears nothing from bob.");

    step("13. Alice unmutes bob: she hears him again at once.");
    as(alice2);
    expect((await unmuteRoute(json(`/api/world/mutes?member_id=${bob.uid}`, "DELETE"))).status).toBe(200);
    await sleep(N.CHAT.gapMs);
    say(bob2, "hi alice");
    await until(() => alice2.lines.length === 1, "alice hears bob again");
    step(`   alice heard: "${texts(alice2)[0]}"`);

    step("14. Player block: alice blocks bob. Neither hears the other (live); carol hears both. Unblock restores it.");
    expect(await (await blockRoute(json("/api/world/blocks", "POST", { member_id: bob.uid }))).json()).toMatchObject({ ok: true, realtime: "applied" });
    await sleep(N.CHAT.gapMs);
    const [aN, bN] = [alice2.lines.length, bob2.lines.length];
    say(bob2, "blocked now");
    say(alice2, "same to you");
    await until(() => carol.lines.some((l) => l.text === "same to you"), "carol hears both");
    await sleep(300);
    expect(alice2.lines.slice(aN).map((l) => l.text)).toEqual(["same to you"]); // her own copy only
    expect(bob2.lines.slice(bN).map((l) => l.text)).toEqual(["blocked now"]);
    expect((await unblockRoute(json(`/api/world/blocks?member_id=${bob.uid}`, "DELETE"))).status).toBe(200);
    step("   blocked both ways, then unblocked.");

    step("15. Only T1/T2 can use the queue and the moderation actions.");
    as(alice);
    expect((await queueGet()).status).toBe(403);
    expect((await queuePost(json("/api/admin/moderation", "POST", { kind: "world", id: lineReport.id, action: "dismiss" }))).status).toBe(403);
    expect((await moderate(json("/api/identity/moderate", "POST", { member_id: bob.uid, action: "remove" }))).status).toBe(403);
    step("   a player (T5) is refused by the queue, the action route and the moderate route.");
    if (process.env.MOD_EVIDENCE_DIR) writeFileSync(`${process.env.MOD_EVIDENCE_DIR}/flow-steps.txt`, log.join("\n") + "\n");
  });
});
