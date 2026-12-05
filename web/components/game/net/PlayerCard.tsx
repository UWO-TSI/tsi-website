"use client";

/**
 * A player's card (specs/v1-drop.md §3, specs/multiplayer.md §6): opened by clicking someone in the world, a chat line's
 * name, the people list or the friends list. Their world name (never a real one, row 222), the member dot, their level
 * when they're in view, and what you can do: Add friend (or accept their request), Wave, and for a friend where they are
 * and Join (into their shard);
 * mute (saved, POST /api/world/mutes: their lines, bubbles and emotes stop for you, in the island now and next time; they
 * aren't told), block (persistent, POST /api/world/blocks: no chat lines or
 * emotes between you, both ways; avatars still show) and report (POST /api/world/report: a line from the chat, or the
 * player, with a reason; it lands in the T1/T2 queue with the room's last lines).
 */
import { useEffect, useState, type ReactNode } from "react";
import { Ban, Flag, Hand, Heart, LogIn, UserPlus, Volume2, VolumeX } from "lucide-react";
import { Badge, Button, ConfirmDialog, List, ListRow, Sheet, toast } from "@/components/gui";
import { useNetStatus } from "@/lib/net/netStore";
import { addFriend, answer, joinFriend, refreshFriends, useFriends, waveAt, whereOf } from "./friendActions";
import { chatStore } from "@/lib/net/chat";
import { REPORT_REASONS, blockWorld, muteList, muteWorld, reportWorld, unmuteWorld } from "@/lib/world/api";
import { activeNet } from "./active";
import { closeCard, useCard, type CardTarget } from "./cards";
import s from "./card.module.css";

/** Their level and member dot from the player in your view, when they're in it. */
function inView(t: CardTarget): { level: number; member: boolean } | null {
  const reg = activeNet()?.remotes;
  if (!reg) return null;
  for (let i = 0; i < reg.size; i++) {
    const p = reg.at(i).player;
    if (p.uid === t.uid) return { level: p.level, member: p.member };
  }
  return null;
}

function Report({ t, onDone }: { t: CardTarget; onDone: () => void }) {
  const [reason, setReason] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const send = async () => {
    if (!reason) return;
    setBusy(true);
    setError(null);
    const room = (activeNet() as { roomId?: string | null } | null)?.roomId ?? undefined;
    const r = await reportWorld(t.lineId ? { line_id: t.lineId, reason } : { member_id: t.uid, room_id: room, reason });
    setBusy(false);
    if (!r.ok) { setError(r.error); return; }
    toast("Thanks for telling us. A moderator will take a look.");
    onDone();
  };
  return <div className={s.report}>
    <p className={s.lead}>{t.lineId ? "What's wrong with what they said?" : `What's going on with ${t.name}?`}</p>
    <div role="radiogroup" aria-label="Reason" className={s.reasons}>
      {REPORT_REASONS.map(r => <button key={r} type="button" role="radio" aria-checked={reason === r} className={s.reason} onClick={() => setReason(r)}>{r}</button>)}
    </div>
    {error && <p className={s.error} role="alert">{error}</p>}
    <div className={s.actions}>
      <Button variant="quiet" size="sm" onClick={onDone}>Never mind</Button>
      <Button size="sm" disabled={!reason || busy} onClick={send}>{busy ? "Sending…" : "Send report"}</Button>
    </div>
    <p className={s.small}>The last few lines of chat go with it, so a moderator can see what happened.</p>
  </div>;
}

/** Friends (v1): add or accept, wave, and for a friend where they are and Join. */
function FriendRow({ t }: { t: CardTarget }) {
  const f = useFriends(), status = useNetStatus();
  const [busy, setBusy] = useState(false);
  const v = f.view, friend = !!v?.friends.some(x => x.member_id === t.uid);
  const incoming = !!v?.incoming.some(x => x.member_id === t.uid), outgoing = !!v?.outgoing.some(x => x.member_id === t.uid);
  const online = f.online.find(o => o.uid === t.uid);
  const myShard = status.kind === "joined" ? status.shard : null;
  const run = async (fn: () => Promise<unknown>) => { setBusy(true); await fn(); setBusy(false); };
  return <>
    {friend && <p className={s.status}><Heart size={12} aria-hidden /> Friends · {online ? whereOf(online.area) : "Not on the island right now"}</p>}
    <div className={s.friendRow}>
      {friend ? null
        : incoming ? <Button size="sm" disabled={busy} onClick={() => run(() => answer(t.uid, t.name, true))}><UserPlus size={15} aria-hidden /> Accept friend</Button>
        : outgoing ? <Badge tone="sage">Request sent</Badge>
        : <Button size="sm" disabled={busy} onClick={() => run(() => addFriend({ member_id: t.uid }, t.name))}><UserPlus size={15} aria-hidden /> Add friend</Button>}
      <Button size="sm" variant="secondary" onClick={() => waveAt(t.sid)}><Hand size={15} aria-hidden /> Wave</Button>
      {friend && online && online.shard !== myShard && <Button size="sm" variant="secondary" disabled={busy} onClick={() => run(() => joinFriend(t.uid, t.name))}><LogIn size={15} aria-hidden /> Join</Button>}
    </div>
  </>;
}

/** The card. */
export default function PlayerCard({ children }: { children?: (t: CardTarget) => ReactNode }) {
  const t = useCard();
  const chat = chatStore();
  const [view, setView] = useState<"main" | "report">("main");
  const [confirmBlock, setConfirmBlock] = useState(false);
  const [busy, setBusy] = useState(false);
  const [muted, setMuted] = useState(false);
  const [shown, setShown] = useState<CardTarget | null>(null);
  // A new card starts at its main view with its own mute state.
  if (t && t !== shown) { setShown(t); setView("main"); setMuted(chat.isMuted(t.uid)); }
  const close = () => { closeCard(); setConfirmBlock(false); };
  // Your saved mutes, once per page, so the card knows who's already muted.
  useEffect(() => {
    if (!chat.claimMutes()) return;
    void muteList().then(r => { if (r.ok) chat.seedMuted(r.mutes.map(m => m.member_id)); else chat.unclaimMutes(); });
  }, [chat]);
  const me = chat.selfUid;
  const seen = t ? inView(t) : null;
  const member = seen?.member ?? t?.member ?? false;

  // One tap: the card changes now, the server saves it; a save that fails puts it back and says so.
  const toggleMute = async () => {
    if (!t) return;
    const on = !chat.isMuted(t.uid);
    if (on) chat.mute(t.uid); else chat.unmute(t.uid);
    setMuted(on);
    const r = await (on ? muteWorld(t.uid) : unmuteWorld(t.uid));
    if (r.ok) { toast(on ? `${t.name} is muted. You won't see their chat or emotes.` : `${t.name} is unmuted.`); return; }
    if (on) chat.unmute(t.uid); else chat.mute(t.uid);
    setMuted(!on);
    toast(r.error);
  };
  const block = async () => {
    if (!t) return;
    setBusy(true);
    const r = await blockWorld(t.uid);
    setBusy(false);
    setConfirmBlock(false);
    if (!r.ok) { toast(r.error); return; }
    chat.blocked(t.uid);
    // A block ends the friendship (server and database): the heart and the list follow now, not at the next minute's sync.
    void refreshFriends();
    toast(`${t.name} is blocked. You won't see each other's chat.`);
    close();
  };

  return <>
    <Sheet open={!!t && !confirmBlock} onClose={close} size="sm" testId="player-card" title={t?.name ?? ""}
      eyebrow={<span className={s.eyebrow}>{member && <span className={s.dot} role="img" aria-label="TSI member" title="TSI member" />}{member ? "TSI member" : "Islander"}{seen && seen.level > 0 ? ` · Lv ${seen.level}` : ""}</span>}>
      {t && (t.uid === me ? <p className={s.lead}>That&apos;s you!</p> : view === "report" ? <Report t={t} onDone={() => setView("main")} /> : <>
        <FriendRow t={t} />
        {children?.(t)}
        <List label="Chat">
          <ListRow icon={muted ? <Volume2 size={18} /> : <VolumeX size={18} />} title={muted ? "Unmute" : "Mute"} detail={muted ? "See their chat again" : "Hide their chat and emotes"} onClick={toggleMute} />
          <ListRow icon={<Ban size={18} />} title="Block" detail="No chat or emotes between you" onClick={() => setConfirmBlock(true)} />
          <ListRow icon={<Flag size={18} />} title={t.lineId ? "Report this line" : "Report"} detail="Tell a moderator" onClick={() => setView("report")} />
        </List>
      </>)}
    </Sheet>
    <ConfirmDialog open={!!t && confirmBlock} title={`Block ${t?.name ?? ""}?`} confirmLabel="Block" cancelLabel="Not now" danger busy={busy}
      onConfirm={block} onCancel={() => setConfirmBlock(false)}>
      You won&apos;t see each other&apos;s chat or emotes, and you won&apos;t be friends. You can unblock them from your friends list.
    </ConfirmDialog>
  </>;
}
