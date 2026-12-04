# Lane: body-push (her 2 m body becomes the game's default, ready to merge)

Worktree `.claude/worktrees/body-push`, branch `game/body-push`, cut from `game/character-run` at 5d5d4b94e. Agent type
`uwotsi-lane`. Integration only: merges, gates, the switch prepared behind one flag (left off), a walkthrough with it on.

## Why (David, 2026-12-04)

"the body needs to be pushed soon when things are finallzied"

Body page 6 is fully approved (body-2m done). face-hair (hats round 4), movement (page 4) and movement-tech (page 3)
are still finishing rounds. This lane prepares the integration so the final merge is quick when they land. The
coordinator re-runs the merges when they do. **Don't merge to main and don't flip the flag: the switch needs David's go.**

## Status

- Started 2026-12-04.

## David's decisions

- 2026-12-04: "the body needs to be pushed soon when things are finallzied"

## Next

1. Merge origin/main, game/creator-v2, game/face-hair, game/movement, game/movement-tech (in that order), one commit
   each with a note of the conflicts and how they were resolved.
2. Gates: tsc, eslint on changed files, full vitest alone, perf:check once on the default island with her body on.
3. The switch behind one flag (off), and the list of what must be true at switch time (blockers and follow-ups).
4. Headless walkthrough with the flag on; stills and short clips; the bug list.
5. Report to the coordinator, update this file, stop.

## Tools and gotchas

- Lane files read: `specs/lanes/body-2m.md` (phase 8), and in their worktrees face-hair, movement, movement-tech;
  creator-v2's from its branch.
- Her GLBs (`art/characters/r15/out/r15_dl_*`) are gitignored and served by the dev-only `/api/lab/r15` route.
