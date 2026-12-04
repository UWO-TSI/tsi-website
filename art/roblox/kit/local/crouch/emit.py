import json, sys, re
W = "/Users/DavidLiu/Developer/uwotsi/.claude/worktrees/creator-v2/art/roblox/kit/CreatorAnims.luau"
k = json.load(open(sys.argv[1])); src = open(W).read()
ORDER = ["LowerTorso", "RightUpperLeg", "RightLowerLeg", "RightFoot", "LeftUpperLeg", "LeftLowerLeg", "LeftFoot", "UpperTorso", "Head",
         "RightUpperArm", "LeftUpperArm", "RightLowerArm", "LeftLowerArm", "RightHand", "LeftHand"]
num = lambda v: ("%g" % v)
def tbl(name, t):
    rows = []
    for a, b in [(0, 1), (1, 4), (4, 7), (7, 9), (9, 11), (11, 13), (13, 15)]:
        rows.append("\t" + " ".join(f"{j} = {{ {', '.join(num(v) for v in t[j])} }}," for j in ORDER[a:b]))
    return f"local {name} = {{\n" + "\n".join(rows) + "\n}\n"
body = tbl("KNEEL", k["base"]) + "".join(tbl(f"K{int(t * 10)}", tt) for t, tt in k["keys"])
i = src.index("local KNEEL = {"); j = src.index("M.clips = {"); j = src.index("\n}\n", j) + 3
clips = ("M.clips = {\n\tCreatorCrouch = { loop = true, keys = {\n\t\t{ 0, KNEEL },\n"
         + "".join(f"\t\t{{ {num(t)}, K{int(t * 10)} }},\n" for t, _ in k["keys"]) + "\t\t{ 6.0, KNEEL },\n\t} },\n}\n")
# keep the comment between the tables and the clips
mid = src[src.index("-- The loop (6 s)"):src.index("M.clips = {")]
open(W, "w").write(src[:i] + body + "\n" + mid + clips + src[j:])
