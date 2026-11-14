"""br-skeleton: our Advanced R15 skeletons (the three builds, at 1.5 m), front and side, labelled. Nothing of Roblox's rig
files is drawn or read: the joints come from out/r15_<build>.json (build_body.py).

  python3 art/characters/r15/skeleton_chart.py <out.png>
"""
import json, os, sys
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

HERE = os.path.dirname(os.path.abspath(__file__))
BUILDS = {"normal": "#2e86ab", "slender": "#d1495b", "snatched": "#3b8f4f"}
LABEL = {"normal": "Rthro Normal", "slender": "Rthro Slender", "snatched": "snatched"}
ADVANCED = {"Spine", "Chest", "LeftClavicle", "RightClavicle", "LeftToeBase", "RightToeBase"}
info = {b: json.load(open(os.path.join(HERE, "out", f"r15_{b}.json"))) for b in BUILDS}
fig, axes = plt.subplots(1, 2, figsize=(13, 9), gridspec_kw={"width_ratios": [1.5, 1]})
for ax, (i, title) in zip(axes, ((0, "front (x, y)"), (2, "side (z, y): the face toward +z"))):
    for b, col in BUILDS.items():
        d, k = info[b], info[b]["stud_m"]
        J = {n: [p[0] * k, p[1] * k, p[2] * k] for n, p in d["joints_studs"].items()}
        for n, par in d["tree"].items():
            if par and n != "HumanoidRootNode":
                ax.plot([J[par][i], J[n][i]], [J[par][1], J[n][1]], color=col, lw=1.6, alpha=0.85)
        std = [n for n in J if n not in ADVANCED]
        ax.scatter([J[n][i] for n in std], [J[n][1] for n in std], s=22, color=col, zorder=4, label=f"{LABEL[b]} (head {d['head_m']:.2f} m, {d['heads_tall']} heads)")
        ax.scatter([J[n][i] for n in ADVANCED], [J[n][1] for n in ADVANCED], s=46, marker="D", facecolors="none", edgecolors=col, zorder=5)
        ax.axhline(d["height_m"], color=col, lw=0.6, ls=":")
        if b == "snatched":
            for n, p in J.items():
                if n in ("Root", "HumanoidRootNode") or (i == 2 and n.startswith("Right")): continue
                ax.annotate(n, (p[i], p[1]), xytext=(6 if p[i] >= 0 else -6, 3), textcoords="offset points", fontsize=7.5,
                            ha="left" if p[i] >= 0 else "right", color="#0b4f2c" if n in ADVANCED else "#222")
            A = {n: [p[0] * k, p[1] * k, p[2] * k] for n, p in d["attachments_studs"].items()}
            ax.scatter([p[i] for p in A.values()], [p[1] for p in A.values()], marker="x", s=24, color="#e08e0b", zorder=6,
                       label="attachments (snatched)" if i == 0 else None)
    ax.axhline(1.0, color="#999", lw=1, ls="--")
    ax.text(ax.get_xlim()[0] if i == 0 else 0, 1.005, " today's character: 1.0 m", fontsize=8, color="#666")
    ax.set_aspect("equal"); ax.set_title(title); ax.grid(alpha=0.25); ax.set_xlabel("metres"); ax.axhline(0, color="#7a9", lw=1)
axes[0].scatter([], [], s=46, marker="D", facecolors="none", edgecolors="#555", label="Advanced R15 joints: Spine, Chest, clavicles, toes")
axes[0].legend(loc="upper left", fontsize=8)
fig.suptitle("Advanced R15 skeletons at 1.5 m: Root, 15 parts and the optional Spine, Chest, clavicles and toes (joints from our anatomy and Roblox's public Rthro scaling)", fontsize=10)
fig.tight_layout()
fig.savefig(sys.argv[1], dpi=110)
