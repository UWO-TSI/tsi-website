#!/bin/zsh
# The reflection creator's clips (CreatorAnims.luau) to art/characters/r15/studio/creator/*.rbxmx without Studio (lane
# creator-v2): runs the module under luau (brew install luau) with head.luau's mocks (lane body-2m's), writes each clip
# with BodyAnims.toXml, and prints each clip's keys, poses and summed CFrame components.
set -eu
K="${0:A:h}"; R="$K/../../../.."; T=$(mktemp -d)
{
  cat "$K/head.luau"
  for m in HerLoco HerFish HerTools; do echo "script.Parent.$m = (function()"; cat "$K/../$m.luau"; echo 'end)()'; done
  echo 'script.Parent.BodyAnims = (function()'; cat "$K/../BodyAnims.luau"; echo 'end)()'
  echo 'local M = (function()'; cat "$K/../CreatorAnims.luau"; echo 'end)()'
  cat <<'LUA'
local seqs = M.build({})
for name, ks in pairs(seqs) do
	local s, n = 0, 0
	local function walk(p) for _, c in ipairs(p._kids) do if c.ClassName == "Pose" then if c.Weight > 0 then for _, v in ipairs({ c.CFrame:GetComponents() }) do s += v end; n += 1 end; walk(c) end end end
	for _, kf in ipairs(ks._kids) do walk(kf) end
	print(string.format("--SUM %s keys %d poses %d sum %.6f", name, #ks._kids, n, s))
	print("<!--CLIP " .. name .. "-->")
	print(script.Parent.BodyAnims.toXml(ks))
end
LUA
} > "$T/all.luau"
luau "$T/all.luau" > "$T/out.txt"
grep '^--SUM' "$T/out.txt"
mkdir -p "$R/art/characters/r15/studio/creator"
python3 - "$T/out.txt" "$R/art/characters/r15/studio/creator" <<'PY'
import re, sys
s = open(sys.argv[1]).read(); parts = re.split(r'<!--CLIP (\w+)-->\n', s)
for name, body in zip(parts[1::2], parts[2::2]):
    open(f"{sys.argv[2]}/{name}.rbxmx", "w").write("\n".join(l for l in body.split("\n") if not l.startswith("--SUM")).strip() + "\n")
PY
rm -rf "$T"
