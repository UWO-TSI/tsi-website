# CreatorCrouch solver (lane creator-v2)

Solves the reflection creator's kneel against both her rigs (girl, boy) and the boat's hull mesh, then builds and checks it.

- `solve.mjs both [rounds] [iters]`: Nelder-Mead with restarts over the pose (and the reflection camera's elevation and
  azimuth) from `best_both.json`. Scores: legs clear of the hull's inside wall by 1.5 cm, shins and toes on the floor,
  hands flat on the rail's top (palm down, fingers outboard and draped), no other part into the boat, about a quarter of
  her torso's front seen by the mirror camera past the rail and past her own head and arms, her face toward that camera.
- `build.sh`: loop keys (`keys.mjs`: each arm re-solved per key so the hands stay put), `emit.py` into
  `CreatorAnims.luau`, `creator.sh`, `roblox-anim.mjs` onto both clip files, then `check.mjs` on every frame (30 fps).
- Run from a scratch copy: it expects `girl_base.glb` and `boy_base.glb` (character-run's clip files), `cur.rbxmx` (any
  CreatorCrouch export, for the pose tree) and a `node_modules` link to `web/node_modules` beside the scripts.
- The hull's faces are not consistently wound, so nothing is signed by normals: a leg point is inside the cavity when a
  horizontal ray from the boat's centreline reaches it without a hit; any other point is free if that ray or a ray down
  from above reaches it.
