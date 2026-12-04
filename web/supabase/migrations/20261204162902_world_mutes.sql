-- ─── Player mutes, one open player report each, and a closed guestbook door ───
--
-- specs/lanes/moderation.md (launch blocker 4, specs/launch/blockers-dec20.md). Apply after 20261003190000_world_chat.
--
-- - world_mutes: a player hides another player's chat lines, bubbles and emotes for themselves (persistent, like a block,
--   but one way and nothing else changes: avatars, friends and presence stay). Written only by /api/world/mutes with the
--   service role; the realtime server reads them at join (realtime/src/sources.ts) and hears changes through
--   POST /internal/mute. Not the same thing as a moderator's mute (member_identity.muted_until).
-- - world_reports: one open report of a player (from the roster, no line) per reporter and target, so repeating the report
--   can't pile up in the queue. A line is already once per reporter (idx_world_reports_once).
-- - guestbook_entries: nothing in the app writes it, and its INSERT policy let any signed-in browser write 200 characters
--   straight to the table past every server check (the word filter, rate limits). The policy and the grant go; the day a
--   guestbook ships it writes through a route like the others.
--
-- Member ids only. Rollback (SQL editor):
--   drop index if exists idx_world_reports_open_player;
--   drop table if exists world_mutes;
--   (the guestbook policy: see 019_community_loops.sql, "Guestbook entries insertable by self")

CREATE TABLE IF NOT EXISTS world_mutes (
  muter_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  muted_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (muter_id, muted_id),
  CHECK (muter_id <> muted_id)
);
CREATE INDEX IF NOT EXISTS idx_world_mutes_muted ON world_mutes (muted_id);
ALTER TABLE world_mutes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON world_mutes FROM anon, authenticated;

-- Before the index: the old code let one reporter file the same player report up to 5 an hour, and a unique index would
-- refuse to build over those. Keep each reporter's oldest open player report per target, dismiss the repeats.
UPDATE world_reports r SET status = 'dismissed', resolved_at = NOW()
WHERE r.line_id IS NULL AND r.status = 'open' AND r.reporter_id IS NOT NULL
  AND EXISTS (SELECT 1 FROM world_reports o WHERE o.reporter_id = r.reporter_id AND o.target_id = r.target_id
              AND o.line_id IS NULL AND o.status = 'open' AND (o.created_at, o.id) < (r.created_at, r.id));

CREATE UNIQUE INDEX IF NOT EXISTS idx_world_reports_open_player
  ON world_reports (reporter_id, target_id) WHERE line_id IS NULL AND status = 'open';

DO $$
BEGIN
  IF to_regclass('public.guestbook_entries') IS NOT NULL THEN
    DROP POLICY IF EXISTS "Guestbook entries insertable by self" ON public.guestbook_entries;
    REVOKE INSERT ON public.guestbook_entries FROM anon, authenticated;
  END IF;
END $$;
