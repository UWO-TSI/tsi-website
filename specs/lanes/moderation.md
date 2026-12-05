# Lane: moderation (public chat for the December 20 opening)

Worktree `.claude/worktrees/moderation`, branch `game/moderation`, cut from `feat/game-default-island` at the commit that adds this file. Agent type `uwotsi-lane-light`. Dev port 3489.

## Round 2: David's marks on Moderation 1, approved, ready to merge (2026-11-19, verbatim; https://claude.ai/artifact/HcshW8gG7WcPKhj35RWHY6)

Approved with no note: md1-flow, md1-mask, md1-contact, md1-list, md1-queue, md1-limits, md1-discord, md1-rules, md1-also, md1-questions.
- md1-card (approve): "why is the ui still the old ui? didnt we say flat ui"

Every card approved. md1-card's note ("why is the ui still the old ui? didnt we say flat ui") is the flat-only lane not being merged yet: the player card turns flat with it.

Merge prerequisites (coordinator):
1. Merge `game/flat-only` (its round 2a) first. Then merge origin/main into `game/moderation`, check the player card (Mute, Block, Report) is on the flat kit, reshoot it on desktop and phone, and rerun the gates.
2. **Migration clash (done):** the migration was renamed to `20261204162902_world_mutes.sql` (after main's newest, `20261204090000_remove_headwear.sql`; the old stamp clashed with prereg). It is unapplied.
3. Apply the migration after a prod dump, then deploy the realtime server, then the web.
4. Set `DISCORD_REPORTS_WEBHOOK_URL` on the web host before December 20.

## Why

On December 20 strangers chat with strangers (`specs/launch/blockers-dec20.md` §4). Players are 13 and up, and many are under 18.

## What exists (start here, don't rebuild)

- **Reports and blocks:**
  - `web/lib/world/service.ts` (reports and blocks for world chat, `specs/multiplayer.md` §6, row 298);
  - the routes `web/app/api/world/report`, `web/app/api/identity/{report,moderate}`, `web/app/api/admin/moderation`, `web/app/api/study/chat/[id]/report`.
- **The filter and the limit:**
  - the profanity filter `web/lib/moderation/profanity` (used by the name check, `web/lib/identity/names.ts`);
  - the chat meter `realtime/src/rooms/chat.ts`.
- **The UI:** the player card (`web/components/game/net/PlayerCard.tsx`, which has a block confirm), `FriendsSheet` (a Blocked tab), `ChatDock`.

## Build

1. **The flow end to end:**
   - With two accounts (local dev, in-memory services or staging Supabase, never prod), report a chat line and report a player.
   - See each arrive where a mod can act. Mute the player, and remove them (a ban).
   - Write down every step that fails or is missing, and fix it.
   - Confirm a mod action takes effect live on the realtime server, not only after a rejoin.
2. **The filter everywhere text is shared:**
   - world chat, island names, letters, guestbooks, party and club names, notes on the notice board: anything another player reads.
   - One filter (the existing one), server side, so a modified client can't skip it.
   - Chat lines with a filtered word are masked, not silently dropped.
   - Contact details are blocked in public chat (emails, phone numbers, @handles), as the terms ask (`web/content/legal/terms.md` §3).
3. **Rate limits:**
   - Check the chat meter's numbers against a real typist and a spammer.
   - Add limits to letters, guestbook entries and reports (so reports can't be used to flood mods).
4. **Reports go where mods look:**
   - Each new report posts to a Discord channel through a webhook: who reported, who was reported (world names and ids, never real names or emails), the line and its context, the time, and a link to act in admin.
   - The URL comes from an env var, `DISCORD_REPORTS_WEBHOOK_URL`. Unset, it skips quietly and logs once. Never commit a URL.
   - If Discord fails, the report is still saved.
5. **Players protect themselves:**
   - Block works from the player card and the chat line.
   - Add a **mute**: hide a player's chat and emotes for you without blocking them, undoable from the same places. Persistent, like block.
   - Both are one tap and need no mod. Flat kit only (rows 334 and 335).
6. **The mod one-pager** (`specs/launch/mod-rules.md`):
   - what gets a warning, a mute (with lengths) and a ban;
   - what to do with anything that suggests a child is at risk (escalate to David the same day);
   - how to act in admin.
   - Plain words, one page. It's a draft for David.
7. **Who is a mod:** how a mod account is granted today (a role on the profile?). If there is no clean way, add one an admin can set. David names the mods.

## Rules

- Never touch production. Local, in-memory or staging only.
- Real names never show anywhere a mod or a player sees, Discord included.
- No secrets in the repo.
- Headless only.
- Use the heavy lock for vitest and builds.
- Ports: never 3000, 3300, 3301 or 3390.

## Evidence and gates

- **Evidence:**
  - `specs/evidence/moderation/`: the end-to-end run as a log and screenshots (report, mod view, mute, ban taking effect live);
  - a sample Discord payload as JSON, with fake names;
  - the filter's test table (words and contact details, masked and passed);
  - the mute and block UI, desktop and phone.
- **Gates:**
  - tsc in `web/` and `realtime/`;
  - vitest in `web/` (new world, once) and in `realtime/`;
  - lint on touched files.
- **Migrations:** one new migration if mute or the mod role needs a table, timestamped after the newest in `web/supabase/migrations/`.

## Status

- **Round 2 done (2026-12-04): approved, merged with origin/main, gates green, ready for the coordinator to merge.** Head: see `git log -1` (the report names it). The moderation UI (player card, Friends "Blocked and muted" tab, admin queue, name reports panel) imports only `@/components/gui` and reads `--ui-*` tokens (through `--gui-*` aliases in `styles/game-tokens.css`); `flatOnly.test.ts` passes. Gates: tsc `web/` and `realtime/` clean, eslint on the 100-odd changed files clean, vitest on the moderation areas (34 files, 715 tests) plus `flatOnly.test.ts` pass, realtime suite 242 pass and 1 fail (`sanity.test.ts` "covers the §7 fixtures", fails on main too). Evidence shots in `specs/evidence/moderation/shots/` reshot on the flat kit (desktop and phone). The migration now dismisses repeat open player reports before building its unique index, so it can't fail on old data.
- **Deploy order:** (1) back up prod, apply `20261204162902_world_mutes.sql` on staging, then prod; (2) deploy realtime to Fly (tolerates the table missing, so order is not strict); (3) deploy web (auto on push to main); (4) set `DISCORD_REPORTS_WEBHOOK_URL` on the web host (optional at boot: unset skips quietly and logs once; set before Dec 20). `REALTIME_INTERNAL_URL` and `REALTIME_INTERNAL_SECRET` must already be set on the web host (they carry the new `/internal/mute` call; unset, a mute still saves and the realtime server picks it up at the next join). No new realtime env var.

- Built on branch `game/moderation`, cut from main at 8e81cece9. Head SHA: see `git log -1` (the report names it). Not merged. One migration to apply (below). Needs `DISCORD_REPORTS_WEBHOOK_URL` set on the web host before Dec 20 (David).
- **What was broken (found by reading the code and then running the flow):**
  1. The admin queue page never showed island chat reports (the API sent them, the page ignored them), and had no way to remove a player from the island or let one back. A moderator could not act on an island report without calling the API by hand.
  2. Mods saw real names: the queue API read `profiles.display_name` and the page printed it next to the world name. Now world names only (or "Islander" plus four id characters).
  3. A player's mute lasted one session and lived only on the client.
  4. No contact-detail block anywhere (emails, phone numbers, @handles passed once an account was a week old). A filtered word refused the whole line; the lane asks for masking.
  5. No Discord post. A name report had no rate limit. A roster report of the same player could be sent again and again (5 an hour, all piling up). No daily cap.
  6. `guestbook_entries` let any signed-in browser insert 200 characters straight past every server check (RLS insert policy). Nothing in the app uses the table.
  7. Profile bio and fun fact were not filtered.
  8. Chat limits (6 a minute, 60 an hour) stopped a normal talker (rate-limits evidence).
  9. The "can't chat until" notice ended "p.m.." (two stops).
- **What is fixed:**
  - Filter: `web/lib/moderation/chatText.ts` `containsContact`, `profanity.ts` `maskProfanity`; world chat masks a filtered word and still sends the line (a word spread over several refuses), refuses contact details for everyone (reason `filtered`, own notice, no wire change), and the repeat check runs on what would be shown. Table chat refuses contact details. Profile bio and fun fact are filtered. Names, letters, table chat and NPC chat already refused with one filter, unchanged.
  - Mute: persistent `world_mutes`, `/api/world/mutes`, `/internal/mute`, enforced by the realtime server for lines and emotes (one way, the muted player is not told), card Mute, "Blocked and muted" tab.
  - Reports: Discord post (`web/lib/server/discordReports.ts`) for island lines and players, name reports, notes and table chat; never fails the report; repeats are not posted again; world reports 5 an hour and 15 a day; one open player report per reporter and target; name reports 5 an hour.
  - Queue: island chat section (line, context, hide, hide and mute 7 days, dismiss, mute or remove for 1 day to 1 year), "Off the island now" with Let them back, world names only.
  - Chat limits 10 a minute and 150 an hour (was 6 and 60). Unchanged: 1.5 s gap, 30 s repeat, slow mode.
  - Dev bench: `/api/world/{report,blocks,mutes}` act in memory for `x-dev-as` (like friends), so two headless clients can run it with no Supabase.
- **Migration:** `web/supabase/migrations/20261204162902_world_mutes.sql` (world_mutes, one open player report per reporter and target, closes the guestbook insert door). Not applied anywhere. The realtime server tolerates the table being missing, so deploy order doesn't matter.
- **Gates run:** tsc in `web/` and `realtime/`, vitest in `web/` (touched areas) and `realtime/` (whole suite), lint on touched files. `realtime/test/sanity.test.ts` "covers the §7 fixtures" fails on main too (a retired village fixture; not mine).
- **Evidence:** `specs/evidence/moderation/` (flow log, steps, Discord sample, filter table, rate limits, screenshots).
- **Not done / David decides:** who the mods are and the rota; a dedicated moderator role (today a mod must be T1 or T2, and T2 also opens recruitment); whether to add a warning message; profile bio can still be written straight to Supabase by a modified client (a column revoke is needed); guestbook, island names, party and club names and the notice board do not exist in code yet, each must go through the filter when built.

## Tools and gotchas

- End to end: `cd realtime && MOD_EVIDENCE_DIR=../specs/evidence/moderation npx vitest run test/moderation-e2e.test.ts`. It runs web's real route handlers against a real island server on port 2601. realtime's vitest config and tsconfig alias `@` to `web/` for it, and its tsconfig gains the DOM lib.
- Filter table: `cd web && npx tsx scripts/filterTable.ts > ../specs/evidence/moderation/filter-table.md`.
- Screenshots: `node specs/evidence/moderation/shoot.mjs <out_dir>` with the web dev server on :3489 and the realtime dev server on :2603, every Supabase, service key and Discord var blanked. `web/.env.local` points at production: always blank `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` and `DISCORD_REPORTS_WEBHOOK_URL` on the command line.
- Port 2597 is friends.test.ts's; the e2e uses 2601.
- Mods today: T1 or T2 (`adminContext`), made in the Members admin page (`/api/admin/members/[id]`, only T1 grants T1).

## Next

1. Coordinator: merge, apply the migration, set `DISCORD_REPORTS_WEBHOOK_URL` on the web host, relay David's answers (mods and rota, warning message, moderator role).
