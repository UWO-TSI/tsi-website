"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import NameReportsPanel from "@/components/portal/NameReportsPanel";
import { AdminGate } from "@/components/portal/ProgressionAdminShared";
import { Badge, Button, Card, ErrorNote, Loading, Select } from "@/components/gui";

// Moderation queue (row 221): name reports, reported notes (letters), table chat and world chat (a line or a player),
// the members muted and removed from the island now, and the audit log of every action. World names only: the server
// never sends a real name (`name` is the world name, or "Islander" and four characters of the id).
interface Who { id: string; name: string; world_name: string | null; muted_until: string | null; removed_until: string | null }
interface WorldLine { world_name: string | null; body: string; area: string; created_at: string }
interface WorldReport {
  id: string; reason: string; created_at: string; shard: number | null;
  line: { id: string; body: string; area: string; created_at: string; hidden: boolean } | null;
  context: WorldLine[]; target: Who | null; reporter: Who | null;
}
/** Sanction lengths a moderator picks from (the server takes 1 to 365 days). */
const LENGTHS = [{ days: 1, label: "1 day" }, { days: 7, label: "7 days" }, { days: 30, label: "30 days" }, { days: 365, label: "1 year" }] as const;
interface Report { id: string; body: string; subject: string | null; reason: string | null; reported_at: string; author: Who | null; reporter: Who | null }
interface LogEntry { id: number; action: string; item_kind: string; item_id: string | null; excerpt: string | null; created_at: string; actor: Who | null; target: Who | null }
type Kind = "letter" | "chat";
const ON_TEXT: Record<string, string> = { remove: "removed", remove_mute: "removed and muted", dismiss: "dismissed" };
const ON_MEMBER: Record<string, string> = { mute: "muted", unmute: "unmuted", reset_name: "reset the name of", dismiss: "dismissed a name report about", remove_world: "removed from the island", restore_world: "let back onto the island" };
/** "removed a note by Juniper · “…”", "reset the name of Islander 3f2a · “Rudename”". */
const described = (e: LogEntry) =>
  e.item_kind === "letter" || e.item_kind === "chat"
    ? `${ON_TEXT[e.action] ?? e.action} ${e.item_kind === "letter" ? "a note" : "table chat"} by ${label(e.target)}${e.excerpt ? ` · “${e.excerpt}”` : ""}`
    : e.item_kind === "world_chat"
      ? `${ON_TEXT[e.action] ?? ON_MEMBER[e.action] ?? e.action} world chat by ${label(e.target)}${e.excerpt ? ` · “${e.excerpt}”` : ""}`
      : `${ON_MEMBER[e.action] ?? e.action} ${label(e.target)}${e.excerpt && e.excerpt !== e.target?.world_name ? ` · was “${e.excerpt}”` : ""}`;
const label = (w: Who | null) => (w ? w.name : "A former member");
const PAGE = "mx-auto w-full max-w-6xl px-5 pt-6 pb-16 sm:px-8";
const day = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric", timeZone: "America/Toronto" });
const when = (iso: string) => new Date(iso).toLocaleString("en-CA", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Toronto" });

export default function ModerationPage() {
  const [queue, setQueue] = useState<{ letters: Report[]; chat: Report[]; world: WorldReport[]; muted: Who[]; removed: Who[]; log: LogEntry[] } | null>(null);
  const [days, setDays] = useState<Record<string, number>>({});
  const [msg, setMsg] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const load = useCallback(async () => {
    const body = await fetch("/api/admin/moderation").then((r) => r.json()).catch(() => null);
    setQueue(body?.ok ? { letters: body.letters, chat: body.chat, world: body.world ?? [], muted: body.muted, removed: body.removed ?? [], log: body.log } : { letters: [], chat: [], world: [], muted: [], removed: [], log: [] });
    setLoadError(body?.ok ? null : (body?.error ?? "The reports didn’t load."));
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async fetch, setState is after await
    void load();
  }, [load]);
  const post = async (url: string, body: unknown) => {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const json = await res.json().catch(() => ({}));
    return { ok: res.ok && json.ok === true, error: (json.error as string | undefined) ?? "That didn’t go through." };
  };
  /** A world report: hide the line, hide it and mute 7 days, or leave it. Closes the report. */
  const actWorld = async (r: WorldReport, action: "remove" | "remove_mute" | "dismiss") => {
    const res = await post("/api/admin/moderation", { kind: "world", id: r.id, action });
    setMsg(res.ok ? { remove: "The line is hidden.", remove_mute: `The line is hidden and ${label(r.target)} is muted for 7 days.`, dismiss: "Dismissed. The line stays." }[action] : res.error);
    await load();
  };
  /** Mute or remove the reported player for the chosen length, then hide the line and close the report. */
  const sanction = async (r: WorldReport, action: "mute" | "remove") => {
    if (!r.target) return;
    const n = days[r.id] ?? 7;
    const first = await post("/api/identity/moderate", { member_id: r.target.id, action, days: n });
    if (!first.ok) { setMsg(first.error); return; }
    const closed = await post("/api/admin/moderation", { kind: "world", id: r.id, action: "remove" });
    setMsg(`${label(r.target)} is ${action === "mute" ? "muted" : "removed from the island"} for ${LENGTHS.find((l) => l.days === n)?.label ?? `${n} days`}.${closed.ok ? "" : ` The report didn’t close: ${closed.error}`}`);
    await load();
  };
  const restore = async (w: Who) => {
    const res = await post("/api/identity/moderate", { member_id: w.id, action: "restore" });
    setMsg(res.ok ? `${label(w)} can come back to the island.` : res.error);
    await load();
  };
  const act = async (kind: Kind, r: Report, action: "remove" | "remove_mute" | "dismiss") => {
    const res = await fetch("/api/admin/moderation", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind, id: r.id, action }) });
    const body = await res.json().catch(() => ({}));
    setMsg(res.ok && body.ok ? { remove: "Removed.", remove_mute: `Removed, and ${label(r.author)} is muted for 7 days.`, dismiss: "Dismissed. The text stays up." }[action] : (body.error ?? "That didn’t go through."));
    await load();
  };
  const unmute = async (w: Who) => {
    const res = await fetch("/api/identity/moderate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ member_id: w.id, action: "unmute" }) });
    const body = await res.json().catch(() => ({}));
    setMsg(res.ok && body.ok ? `${label(w)} can write again.` : (body.error ?? "That didn’t go through."));
    await load();
  };
  // The server's list: muted until later than now.
  const mutedNow = (w: Who | null): w is Who => !!w && !!queue?.muted.some((m) => m.id === w.id);

  const section = (kind: Kind, title: string, rows: Report[]) => (
    <Card as="section" className="mb-4">
      <h2 className="mb-3 text-base font-extrabold text-[var(--gui-ink-strong)]">{title} ({rows.length} open)</h2>
      {rows.length === 0 ? (
        <p className="text-sm text-[var(--gui-muted)]">Nothing reported right now.</p>
      ) : (
        <ul>
          {rows.map((r) => (
            <li key={r.id} className="border-t-2 border-dashed border-[var(--gui-paper-edge)] py-3 first:border-t-0 first:pt-0 last:pb-0">
              <p className="whitespace-pre-wrap text-sm text-[var(--gui-ink)]">{r.subject ? <b className="font-extrabold text-[var(--gui-ink-strong)]">{r.subject}: </b> : null}{r.body}</p>
              <p className="mt-1 text-xs text-[var(--gui-muted)]">
                By {label(r.author)}{mutedNow(r.author) ? ` · muted until ${day(r.author.muted_until!)}` : ""} · reported by {label(r.reporter)} · {day(r.reported_at)}
                {r.reason ? ` · “${r.reason}”` : ""}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {mutedNow(r.author) ? <Button size="sm" variant="quiet" onClick={() => unmute(r.author!)}>Unmute</Button> : null}
                <Button size="sm" variant="danger" onClick={() => act(kind, r, "remove")}>Remove</Button>
                <Button size="sm" variant="danger" onClick={() => act(kind, r, "remove_mute")}>Remove and mute for 7 days</Button>
                <Button size="sm" variant="quiet" onClick={() => act(kind, r, "dismiss")}>Dismiss</Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );

  return (
    <AdminGate>
      <div className={PAGE}>
        <Link href="/student/dashboard/admin" className="mb-2 inline-flex items-center gap-1.5 text-sm font-bold text-[var(--gui-ink-2)] hover:text-[var(--gui-ink-strong)]">
          <ArrowLeft size={16} aria-hidden /> Back to admin
        </Link>
        <h1 className="text-2xl font-extrabold text-[var(--gui-ink-strong)]">Moderation queue</h1>
        <p className="mt-1 mb-6 text-sm text-[var(--gui-muted)]">Reports from members, by world name. Remove hides the text. A mute stops the player writing (notes, table chat and island chat); removing them from the island closes them out until the date you pick.</p>
        {msg ? <p role="status" className="mb-4 rounded-2xl bg-[var(--gui-paper-warm)] px-4 py-2.5 text-sm font-bold text-[var(--gui-ink)]">{msg}</p> : null}
        <NameReportsPanel showEmpty />
        {queue === null ? (
          <Loading label="Getting the reports…" />
        ) : loadError ? (
          <ErrorNote onRetry={() => void load()}>{loadError}</ErrorNote>
        ) : (
          <>
            <Card as="section" className="mb-4" data-testid="world-reports">
              <h2 className="mb-3 text-base font-extrabold text-[var(--gui-ink-strong)]">Island chat ({queue.world.length} open)</h2>
              {queue.world.length === 0 ? (
                <p className="text-sm text-[var(--gui-muted)]">Nothing reported right now.</p>
              ) : (
                <ul>
                  {queue.world.map((r) => (
                    <li key={r.id} className="border-t-2 border-dashed border-[var(--gui-paper-edge)] py-3 first:border-t-0 first:pt-0 last:pb-0">
                      <p className="text-sm text-[var(--gui-ink)]">
                        <b className="font-extrabold text-[var(--gui-ink-strong)]">{r.line ? "A line" : "A player"}</b> · {label(r.target)} · reported by {label(r.reporter)} · {when(r.created_at)}
                        {r.target?.removed_until && new Date(r.target.removed_until) > new Date() ? <> <Badge tone="danger">off the island until {day(r.target.removed_until)}</Badge></> : null}
                        {r.target?.muted_until && new Date(r.target.muted_until) > new Date() ? <> <Badge tone="warn">muted until {day(r.target.muted_until)}</Badge></> : null}
                      </p>
                      <p className="mt-1 text-xs text-[var(--gui-muted)]">“{r.reason}”</p>
                      {r.line ? <p className="mt-2 whitespace-pre-wrap rounded-xl bg-[var(--gui-paper-warm)] px-3 py-2 text-sm text-[var(--gui-ink)]">{r.line.body}{r.line.hidden ? <> <Badge>hidden</Badge></> : null}</p> : null}
                      {r.context.length ? (
                        <details className="mt-2 text-xs text-[var(--gui-ink-2)]">
                          <summary className="cursor-pointer font-bold">The room around it ({r.context.length} lines)</summary>
                          <ul className="mt-1 space-y-0.5">{r.context.map((l, i) => <li key={i}><b>{l.world_name ?? "Islander"}</b> ({l.area}): {l.body}</li>)}</ul>
                        </details>
                      ) : null}
                      <div className="mt-2 flex flex-wrap items-end gap-2">
                        {r.line ? <>
                          <Button size="sm" variant="danger" onClick={() => actWorld(r, "remove")}>Hide the line</Button>
                          <Button size="sm" variant="danger" onClick={() => actWorld(r, "remove_mute")}>Hide and mute 7 days</Button>
                        </> : null}
                        <Button size="sm" variant="quiet" onClick={() => actWorld(r, "dismiss")}>Dismiss</Button>
                      </div>
                      <div className="mt-2 flex flex-wrap items-end gap-2">
                        <Select label="Length" value={days[r.id] ?? 7} onChange={(e) => setDays({ ...days, [r.id]: Number(e.target.value) })}>
                          {LENGTHS.map((l) => <option key={l.days} value={l.days}>{l.label}</option>)}
                        </Select>
                        <Button size="sm" variant="danger" onClick={() => sanction(r, "mute")}>Mute them</Button>
                        <Button size="sm" variant="danger" onClick={() => sanction(r, "remove")}>Remove them from the island</Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            {section("letter", "Notes", queue.letters)}
            {section("chat", "Table chat", queue.chat)}
            <Card as="section" className="mb-4">
              <h2 className="mb-3 text-base font-extrabold text-[var(--gui-ink-strong)]">Muted now ({queue.muted.length})</h2>
              {queue.muted.length === 0 ? (
                <p className="text-sm text-[var(--gui-muted)]">No one is muted.</p>
              ) : (
                <ul>
                  {queue.muted.map((w) => (
                    <li key={w.id} className="flex flex-wrap items-center gap-3 border-t-2 border-dashed border-[var(--gui-paper-edge)] py-2 text-sm first:border-t-0 first:pt-0 last:pb-0">
                      <span className="font-bold text-[var(--gui-ink)]">{label(w)}</span>
                      <span className="text-xs text-[var(--gui-muted)]">until {w.muted_until ? when(w.muted_until) : "?"}</span>
                      <Button size="sm" variant="quiet" className="ml-auto" onClick={() => unmute(w)}>Unmute</Button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card as="section" className="mb-4" data-testid="removed-now">
              <h2 className="mb-3 text-base font-extrabold text-[var(--gui-ink-strong)]">Off the island now ({queue.removed.length})</h2>
              {queue.removed.length === 0 ? (
                <p className="text-sm text-[var(--gui-muted)]">No one is removed.</p>
              ) : (
                <ul>
                  {queue.removed.map((w) => (
                    <li key={w.id} className="flex flex-wrap items-center gap-3 border-t-2 border-dashed border-[var(--gui-paper-edge)] py-2 text-sm first:border-t-0 first:pt-0 last:pb-0">
                      <span className="font-bold text-[var(--gui-ink)]">{label(w)}</span>
                      <span className="text-xs text-[var(--gui-muted)]">until {w.removed_until ? when(w.removed_until) : "?"}</span>
                      <Button size="sm" variant="quiet" className="ml-auto" onClick={() => restore(w)}>Let them back</Button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card as="section" className="mb-4">
              <h2 className="mb-3 text-base font-extrabold text-[var(--gui-ink-strong)]">Audit log (last {queue.log.length})</h2>
              {queue.log.length === 0 ? (
                <p className="text-sm text-[var(--gui-muted)]">No actions yet.</p>
              ) : (
                <ul className="space-y-1.5">
                  {queue.log.map((e) => (
                    <li key={e.id} className="text-sm text-[var(--gui-ink-2)]">
                      <span className="text-[var(--gui-muted)]">{when(e.created_at)}</span> · <span className="font-bold text-[var(--gui-ink-strong)]">{label(e.actor)}</span> {described(e)}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </>
        )}
      </div>
    </AdminGate>
  );
}
