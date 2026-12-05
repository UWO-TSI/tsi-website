/**
 * New reports to the mods' Discord channel (specs/lanes/moderation.md, launch blocker 4). Every route that saves a report
 * calls `notifyDiscordReport` after the save; the report is already safe, so nothing here ever throws or fails a route.
 *
 * - The webhook URL is the server env var DISCORD_REPORTS_WEBHOOK_URL. Never commit one. Unset (local development, tests):
 *   it skips quietly and logs once.
 * - The message names world names and member ids only, never real names or emails, with the line, the room's last lines,
 *   the time and a link to the queue where a moderator acts. Mentions are switched off (`allowed_mentions`), so a line
 *   saying "@everyone" pings no one.
 * - A slow or failing Discord costs the route at most TIMEOUT_MS.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { PLAY_ORIGIN } from "@/lib/hosts";

export const DISCORD_TIMEOUT_MS = 3000;
export const QUEUE_PATH = "/student/dashboard/admin/moderation";

export type ReportKind = "world_line" | "world_player" | "name" | "note" | "table_chat";
export interface ReportWho { id: string; /** A world name, or null before they've chosen one. */ name: string | null }
export interface ReportNotice {
  kind: ReportKind;
  reporter: ReportWho;
  target: ReportWho;
  reason: string;
  /** What was said (a line, a note, a table chat message), as it was shown. */
  text?: string | null;
  /** Where: an area name, a shard. */
  where?: string | null;
  /** The room's last lines before the report, oldest first. */
  context?: { name: string | null; text: string; at?: string }[];
  /** When the report was made. */
  at: Date;
}
export type DiscordResult = "sent" | "skipped" | "failed";
export interface DiscordOptions { env?: Record<string, string | undefined>; fetch?: typeof fetch; log?: (message: string) => void; timeoutMs?: number }

const TITLES: Record<ReportKind, string> = {
  world_line: "Report: a chat line",
  world_player: "Report: a player",
  name: "Report: a world name",
  note: "Report: a note",
  table_chat: "Report: table chat",
};
const COLOR = 0xe0a030;
const FALLBACK = "Islander";

let warned = false;
/** Forget that the missing URL was logged (tests). */
export const resetDiscordWarning = () => void (warned = false);

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
/** Text inside a code block: no way out of the fence, no stray mention. */
const quote = (s: string, n: number) => "```\n" + clip(s.replaceAll("```", "'''").replaceAll("@", "@​"), n) + "\n```";
const who = (w: ReportWho) => `${w.name ?? FALLBACK} (\`${w.id}\`)`;

/** The webhook body for a report (Discord's limits: 25 fields, 1024 per field value, 6000 in all). */
export function reportPayload(n: ReportNotice, link = PLAY_ORIGIN + QUEUE_PATH) {
  const fields = [
    { name: "Reported", value: who(n.target), inline: true },
    { name: "Reported by", value: who(n.reporter), inline: true },
    { name: "Reason", value: clip(n.reason.replaceAll("@", "@​") || "(none)", 300) },
  ];
  if (n.text) fields.push({ name: n.where ? `What was said (${n.where})` : "What was said", value: quote(n.text, 900) });
  if (n.context?.length) {
    const lines = n.context.slice(-10).map((l) => `${l.name ?? FALLBACK}: ${l.text}`).join("\n");
    fields.push({ name: "The room just before", value: quote(lines, 900) });
  }
  return {
    username: "Tethos reports",
    allowed_mentions: { parse: [] as string[] },
    embeds: [{ title: TITLES[n.kind], url: link, description: `[Open the moderation queue](${link}) to act on it.`, color: COLOR, fields, timestamp: n.at.toISOString() }],
  };
}

export async function notifyDiscordReport(n: ReportNotice, o: DiscordOptions = {}): Promise<DiscordResult> {
  const log = o.log ?? ((m: string) => console.warn(m));
  const url = (o.env ?? process.env).DISCORD_REPORTS_WEBHOOK_URL;
  if (!url) {
    if (!warned) { warned = true; log("discord reports: DISCORD_REPORTS_WEBHOOK_URL is not set; new reports are saved but not posted"); }
    return "skipped";
  }
  try {
    const res = await (o.fetch ?? fetch)(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(reportPayload(n)),
      cache: "no-store",
      signal: AbortSignal.timeout(o.timeoutMs ?? DISCORD_TIMEOUT_MS),
    });
    if (res.ok) return "sent";
    log(`discord reports: HTTP ${res.status}`); // never the URL
  } catch (e) {
    log(`discord reports: ${e instanceof Error ? e.name : "error"}`);
  }
  return "failed";
}

/**
 * Post a note or table chat report that a route just saved: reads the reported text and the two world names with the
 * service-role client, then posts. Never throws.
 */
export async function notifyStoredReport(db: SupabaseClient, kind: "note" | "table_chat", id: string, reporterId: string, reason: string, o: DiscordOptions = {}): Promise<DiscordResult> {
  try {
    const row = kind === "note"
      ? await db.from("letters").select("sender_id, subject, body").eq("id", id).maybeSingle()
      : await db.from("study_chat_messages").select("member_id, body").eq("id", id).maybeSingle();
    const r = row.data as { sender_id?: string; member_id?: string; subject?: string | null; body?: string } | null;
    const targetId = r?.sender_id ?? r?.member_id;
    if (!r || !targetId) return "skipped";
    const { data } = await db.from("member_identity").select("member_id, world_name").in("member_id", [reporterId, targetId]);
    const names = new Map(((data ?? []) as { member_id: string; world_name: string | null }[]).map((n) => [n.member_id, n.world_name]));
    return await notifyDiscordReport({
      kind,
      reporter: { id: reporterId, name: names.get(reporterId) ?? null },
      target: { id: targetId, name: names.get(targetId) ?? null },
      reason: reason || "(no reason)",
      text: r.subject ? `${r.subject}: ${r.body ?? ""}` : (r.body ?? ""),
      at: new Date(),
    }, o);
  } catch {
    return "failed";
  }
}

/** Whether a note or table chat message is already reported (check before saving a report: a repeat isn't posted again). */
export async function isReported(db: SupabaseClient, kind: "note" | "table_chat", id: string): Promise<boolean> {
  try {
    const { data } = await db.from(kind === "note" ? "letters" : "study_chat_messages").select("reported").eq("id", id).maybeSingle();
    return (data as { reported?: boolean } | null)?.reported === true;
  } catch {
    return true; // can't tell: better one missed post than a flood
  }
}
