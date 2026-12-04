#!/bin/zsh
# best_both.json -> loop keys -> CreatorAnims.luau -> rbxmx (luau) -> both clip files (roblox-anim) -> every-frame check.
set -eu
S=${0:A:h}; W=/Users/DavidLiu/Developer/uwotsi/.claude/worktrees/creator-v2
cd $S && node keys.mjs girl best_both.json && python3 emit.py keys_girl.json
cd $W && zsh art/roblox/kit/local/creator.sh
T=$(mktemp -d); cp art/characters/r15/studio/creator/CreatorCrouch.rbxmx $T/
for b in girl boy; do (cd web && node scripts/roblox-anim.mjs $T --rig ../art/characters/r15/out/r15_dl_${b}_g15_h115_clips.glb --out ../art/characters/r15/out/r15_dl_${b}_g15_h115_clips.glb --hip 2.93 | tail -1); done
rm -rf $T
cd $S && for b in girl boy; do node check.mjs $W/art/characters/r15/out/r15_dl_${b}_g15_h115_clips.glb; done
