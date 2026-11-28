#!/bin/zsh
# Her Studio clips to art/characters/r15/studio/her/*.rbxmx without pasting base64 out of Studio: runs BodyAnims.luau
# (the same source as ReplicatedStorage.BodyAnims, with HerLoco) under luau (brew install luau) with mocks, and prints each clip's
# keys, poses and summed CFrame components; check those against Studio's before trusting the files.
set -eu
K="${0:A:h}"; R="$K/../../../.."; T=$(mktemp -d)
{ cat "$K/head.luau"; echo 'script.Parent.HerLoco = (function()'; cat "$K/../HerLoco.luau"; echo 'end)()'; echo 'script.Parent.HerFish = (function()'; cat "$K/../HerFish.luau"; echo 'end)()'; echo 'script.Parent.HerTools = (function()'; cat "$K/../HerTools.luau"; echo 'end)()'; echo 'local M = (function()'; cat "$K/../BodyAnims.luau"; echo 'end)()'; cat "$K/tail.luau"; } > "$T/all.luau"
luau "$T/all.luau" > "$T/out.txt"
grep '^--SUM' "$T/out.txt"
python3 - "$T/out.txt" "$R/art/characters/r15/studio/her" <<'PY'
import re, sys
s = open(sys.argv[1]).read(); parts = re.split(r'<!--CLIP (\w+)-->\n', s)
for name, body in zip(parts[1::2], parts[2::2]):
    open(f"{sys.argv[2]}/{name}.rbxmx", "w").write("\n".join(l for l in body.split("\n") if not l.startswith("--SUM")).strip() + "\n")
PY
rm -rf "$T"
