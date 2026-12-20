"""Draw the case-study figures from committed result files.

    python docs/make_figures.py

Reads Kaggle/results/ALL_RUNS.md, Kaggle/EXPERIMENT_PLAN.md and
docs/ANNOTATION-CONVENTION-GAP.md. Writes PNGs to public/case-study/img/.
No number is typed here: if a table is reworded so a regex stops matching,
the script fails instead of drawing stale data.
"""
import re
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "case-study" / "img"
OUT.mkdir(parents=True, exist_ok=True)

PLUM, GREY, INK, RULE = "#7d3a99", "#808080", "#1c1917", "#d6d3d1"
plt.rcParams.update({"font.family": "DejaVu Sans", "font.size": 10,
                     "axes.edgecolor": RULE, "axes.labelcolor": INK,
                     "xtick.color": INK, "ytick.color": INK, "text.color": INK})


def num(s):
    return float(s.replace("*", "").strip())


def rows(path, starts, after=""):
    """Table rows whose first cell matches `starts`, as lists of cells.
    `after`: only look below the first line containing this text."""
    out, on = [], not after
    for line in (ROOT / path).read_text(encoding="utf-8").splitlines():
        on = on or after in line
        if on and line.startswith("|"):
            cells = [c.strip() for c in line.strip().strip("|").split("|")]
            if re.fullmatch(starts, cells[0]):
                out.append(cells)
    return out


t2 = rows("Kaggle/results/ALL_RUNS.md", r"v\d+", "Table 2")
t3 = rows("Kaggle/results/ALL_RUNS.md", r"v\d+", "Table 3")
t2 = t2[:len(t2) - len(t3)]  # rows() keeps reading into Table 3
overall = {c[0]: (c[1], num(c[2])) for c in t3}
perclass = {c[0]: c[2:7] for c in t2 if c[2] != "-"}
assert len(overall) == 16 and overall["v17"][1] == 0.818, "ALL_RUNS.md changed shape"

# ---- Figure 1: mAP50 per run, coloured by who drew the labels ----
runs = [r for r in overall if overall[r][0] != "person-only"]
fig, ax = plt.subplots(figsize=(9.2, 3.9), dpi=200)
for i, r in enumerate(runs):
    name, v = overall[r]
    col = PLUM if name.startswith("andrei") else GREY
    ax.bar(i, v, color=col, width=.72)
    if v == max(overall[x][1] for x in runs) or name.startswith("team-datav1") or r in ("v7", "v11"):
        ax.text(i, v + .012, f"{v:.3f}", ha="center", fontsize=8.5, fontweight="bold", color=col)
ax.set_xticks(range(len(runs)), runs, fontsize=8.5)
ax.set_ylim(0, 1.08); ax.set_ylabel("mAP50, old 50-image bench")
ax.spines[["top", "right"]].set_visible(False)
ax.yaxis.grid(True, color=RULE, lw=.6); ax.set_axisbelow(True)
ax.text(.2, 1.06, "Grey: team-annotated labels", color=GREY, fontweight="bold", fontsize=10, va="top")
ax.text(.2, .99, "Plum: re-annotated labels (Andrei's pass)", color=PLUM, fontweight="bold", fontsize=10, va="top")
fig.tight_layout(); fig.savefig(OUT / "runs.png", facecolor="white"); plt.close(fig)

# ---- Figure 2: the bench leak, and stage 1 vs stage 2 on the clean split ----
gap = (ROOT / "docs/ANNOTATION-CONVENTION-GAP.md").read_text(encoding="utf-8")
leak = {k: int(re.search(rf"mary-andrei (?:\*\*)?{k}/(?:\*\*)? \| (?:\*\*)?(\d+)", gap).group(1)) for k in ("train", "valid", "test")}
assert sum(leak.values()) == 50, leak
stage = [(c[0], num(c[3]), num(c[4])) for c in
         rows("Kaggle/EXPERIMENT_PLAN.md", r"v7[5-9]") if len(c) == 6 and re.match(r"[+-]", c[5])]
assert len(stage) == 5, stage

fig, (a, b) = plt.subplots(1, 2, figsize=(9.2, 3.5), dpi=200, gridspec_kw={"width_ratios": [1, 1.15]})
left = 0
for k, col, hatch in (("train", PLUM, ""), ("valid", "#c9a4d9", ""), ("test", GREY, "")):
    a.barh(0, leak[k], left=left, color=col, height=.5)
    a.text(left + leak[k] / 2, 0, str(leak[k]), ha="center", va="center", fontsize=11, fontweight="bold",
           color="white" if k != "valid" else INK)
    a.text(left + leak[k] / 2, -.42, k, ha="center", va="top", fontsize=9)
    left += leak[k]
a.set_xlim(0, 50); a.set_ylim(-.9, .8); a.axis("off")
a.set_title("The 50 'held-out' images, found in\nthe newer training data", fontsize=10, loc="left", fontweight="bold")
a.text(0, .62, f"{leak['train']} of 50 were in training", color=PLUM, fontsize=9.5, fontweight="bold")

for i, (r, s1, s2) in enumerate(stage):
    b.plot([s2, s1], [i, i], color=RULE, lw=2.5, zorder=1)
    b.scatter([s1], [i], color=PLUM, s=60, zorder=2)
    b.scatter([s2], [i], color=GREY, s=60, zorder=2, marker="s")
    b.text(max(s1, s2) + .003, i, f"{s1:.4f} / {s2:.4f}", va="center", fontsize=8.5)
b.set_yticks(range(len(stage)), [s[0] for s in stage]); b.invert_yaxis()
b.set_xlim(.63, .70); b.set_xlabel("mAP50, 112 clean test images")
b.spines[["top", "right"]].set_visible(False); b.xaxis.grid(True, color=RULE, lw=.6); b.set_axisbelow(True)
b.set_title("Stage 1 vs stage 2, clean split", fontsize=10, loc="left", fontweight="bold", pad=14)
b.text(1, 1.03, "● stage 1   ■ stage 2", transform=b.transAxes, ha="right", fontsize=8.5, color=INK)
fig.tight_layout(); fig.savefig(OUT / "bench.png", facecolor="white"); plt.close(fig)

# ---- Figure 3: per-class table, Word style ----
pick = ["v1", "v7", "v11", "v14", "v17", "v19"]
cols = ["Run", "Name", "exclude-person", "roi-color", "roi-object", "roi-symbol", "roi-text"]
body = [[r, overall[r][0], *[f"{num(x):.3f}" for x in perclass[r]]] for r in pick]
fig, ax = plt.subplots(figsize=(9.2, 2.6), dpi=200); ax.axis("off")
t = ax.table(cellText=body, colLabels=cols, loc="center", cellLoc="center")
t.auto_set_font_size(False); t.set_fontsize(9); t.scale(1, 1.7)
for (r, c), cell in t.get_celld().items():
    cell.set_edgecolor("#999999"); cell.set_linewidth(.6)
    if r == 0:
        cell.set_facecolor("#1c1917"); cell.get_text().set_color("white"); cell.get_text().set_fontweight("bold")
fig.tight_layout(); fig.savefig(OUT / "classes.png", facecolor="white"); plt.close(fig)
print("wrote", sorted(p.name for p in OUT.glob("*.png")))
