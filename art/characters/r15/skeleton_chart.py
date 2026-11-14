"""br-skeleton: our R15 skeleton (each variant) against Roblox's reference rig's joints, front and side, labelled.

  python3 art/characters/r15/skeleton_chart.py <out.png>
The reference's joints are scaled by STUD (the size at which our head is Roblox's classic head) and stood on the floor.
"""
import json, os, sys
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

HERE = os.path.dirname(os.path.abspath(__file__))
REF = json.load(open(os.path.join(HERE, "r15_reference.json")))
VAR = {v: json.load(open(os.path.join(HERE, "out", f"r15_{v}.json"))) for v in ("slim", "between", "athletic")}
STUD = VAR["between"]["stud_m"]
FLOOR = -REF["floor"]
ref = {n: [d["pos"][0] * STUD, (d["pos"][1] + FLOOR) * STUD, d["pos"][2] * STUD] for n, d in REF["joints"].items()}
COL = {"slim": "#d1495b", "between": "#2e86ab", "athletic": "#3b8f4f"}
fig, axes = plt.subplots(1, 2, figsize=(13, 9), gridspec_kw={"width_ratios": [1.6, 1]})
for ax, (i, title) in zip(axes, ((0, "front (x, y)"), (2, "side (z, y): the face toward +z"))):
    for n, d in REF["joints"].items():
        if d["parent"] and n not in ("HumanoidRootNode",):
            p = ref[d["parent"]]; q = ref[n]
            ax.plot([p[i], q[i]], [p[1], q[1]], color="#999", lw=6, alpha=0.35, solid_capstyle="round")
    ax.scatter([p[i] for p in ref.values()], [p[1] for p in ref.values()], s=170, facecolors="none", edgecolors="#555", lw=1.6,
               label="Roblox R15 reference (R15_Block.fbx) x STUD", zorder=3)
    for v, info in VAR.items():
        J = {n: [p[0] * STUD, p[1] * STUD, p[2] * STUD] for n, p in info["joints_studs"].items()}
        for n, d in REF["joints"].items():
            if d["parent"]:
                p, q = J[d["parent"]], J[n]
                ax.plot([p[i], q[i]], [p[1], q[1]], color=COL[v], lw=1.4, alpha=0.9)
        ax.scatter([p[i] for p in J.values()], [p[1] for p in J.values()], s=22, color=COL[v], zorder=4, label=f"ours: {v}")
        if v == "between" and i == 0:
            for n, p in J.items():
                if n in ("Root", "HumanoidRootNode"): continue
                ax.annotate(n, (p[0], p[1]), xytext=(6 if p[0] >= 0 else -6, 4), textcoords="offset points", fontsize=8,
                            ha="left" if p[0] >= 0 else "right")
            ax.annotate("Root = HumanoidRootNode = LowerTorso\n(the Root joint, at the hips)", (0, J["Root"][1]), xytext=(0, -38),
                        textcoords="offset points", fontsize=8, ha="center")
        A = {n: [p[0] * STUD, p[1] * STUD, p[2] * STUD] for n, p in info["attachments_studs"].items()}
        if v == "between":
            ax.scatter([p[i] for p in A.values()], [p[1] for p in A.values()], marker="x", s=30, color="#e08e0b", zorder=5,
                       label="attachments (between)")
            if i == 2:
                for n, p in A.items():
                    if n in ("BodyBackAttachment", "BodyFrontAttachment", "HairAttachment", "FaceFrontAttachment", "RightGripAttachment", "WaistBackAttachment"):
                        ax.annotate(n.replace("Attachment", ""), (p[2], p[1]), xytext=(5, 3), textcoords="offset points", fontsize=7, color="#a0620a")
    ax.set_aspect("equal"); ax.set_title(title); ax.grid(alpha=0.25); ax.set_xlabel("metres"); ax.axhline(0, color="#7a9", lw=1)
axes[0].legend(loc="upper left", fontsize=8)
fig.suptitle("R15 skeleton (15 parts, 15 joints + Root) vs Roblox's reference rig: heights identical; the arms move in with the slimmer torsos", fontsize=11)
fig.tight_layout()
fig.savefig(sys.argv[1], dpi=110)
