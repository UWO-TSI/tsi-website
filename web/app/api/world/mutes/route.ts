import { NextResponse } from "next/server";
import { z } from "zod";
import { badRequest, jsonResult } from "@/lib/server/memberContext";
import { notifyRealtime } from "@/lib/server/realtimeNotify";
import { worldContext } from "@/lib/world/context";
import { listMutes, mutePlayer, unmutePlayer } from "@/lib/world/service";

// Your world chat mutes (specs/lanes/moderation.md): a muted player's chat lines, bubbles and emotes stop reaching you, in
// the island now and every visit after; they aren't told, and avatars, friends and everything else stay as they were.
// One tap, no moderator. Not a moderator's mute (that stops the player writing at all). Any signed-in account.
//   GET                          → { ok, mutes: [{ member_id, world_name, created_at }] }
//   POST   { member_id }         → mute (again is fine)   → { ok, mutes, realtime }
//   DELETE ?member_id=<uuid>     → unmute (not muted is fine) → { ok, mutes, realtime }
// `realtime`: applied (in effect in the island now), skipped (no realtime server configured) or failed (from the next join).
const Member = z.string().uuid();

export async function GET(request: Request) {
  const ctx = await worldContext(request);
  if (ctx instanceof NextResponse) return ctx;
  return jsonResult(await listMutes(ctx.store, ctx.userId), "mutes");
}

export async function POST(request: Request) {
  const ctx = await worldContext(request);
  if (ctx instanceof NextResponse) return ctx;
  const parsed = z.strictObject({ member_id: Member }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return badRequest();
  const target = parsed.data.member_id.toLowerCase();
  const r = await mutePlayer(ctx.store, ctx.userId, target);
  if (!r.ok) return jsonResult(r, "mutes");
  const realtime = await notifyRealtime("/internal/mute", { muter_id: ctx.userId, muted_id: target, muted: true });
  return NextResponse.json({ ok: true, mutes: r.data, realtime });
}

export async function DELETE(request: Request) {
  const ctx = await worldContext(request);
  if (ctx instanceof NextResponse) return ctx;
  const parsed = Member.safeParse(new URL(request.url).searchParams.get("member_id"));
  if (!parsed.success) return badRequest();
  const target = parsed.data.toLowerCase();
  const r = await unmutePlayer(ctx.store, ctx.userId, target);
  if (!r.ok) return jsonResult(r, "mutes");
  const realtime = await notifyRealtime("/internal/mute", { muter_id: ctx.userId, muted_id: target, muted: false });
  return NextResponse.json({ ok: true, mutes: r.data, realtime });
}
