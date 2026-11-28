#!/usr/bin/env python3
"""Cheap CPU pre-filter for generated art, run BEFORE the art-director sees a batch.

Keeps only plausible candidates so review sheets stay small.
Modes:
  fx   : isolated subject on pure black (corners/border near black, subject not touching the edge, sane fill)
  hero : full-body subject on a flat background (subject not touching the edge, sane fill)
  backdrop : full-frame arena/splash backdrop, no cut-out (size/aspect, not blank, not flat, little
             transparency, calm centre, no text/watermark-like band of dense fine edges)
Usage: python3 -I prefilter.py <mode> <dir> [--keep N] [--json out.json]
Needs Pillow (the repo art venv). Prints PASS/FAIL per file with the reason; never edits images.
"""
import json, sys, os
from PIL import Image

def stats(path, mode):
    im = Image.open(path).convert("RGB")
    im.thumbnail((256, 256))
    w, h = im.size
    px = im.load()
    lum = lambda p: (p[0] * 299 + p[1] * 587 + p[2] * 114) // 1000
    border = [lum(px[x, y]) for x in range(w) for y in (0, 1, h - 2, h - 1)] + \
             [lum(px[x, y]) for y in range(h) for x in (0, 1, w - 2, w - 1)]
    bg = sorted(border)[len(border) // 2]
    thr = 40 if mode == "fx" else 28
    fg = [(x, y) for y in range(h) for x in range(w)
          if (lum(px[x, y]) > 40 if mode == "fx" else
              max(abs(px[x, y][i] - px[0, 0][i]) for i in range(3)) > thr)]
    if not fg:
        return dict(bg=bg, fill=0.0, edge=0.0, empty=True)
    xs = [p[0] for p in fg]; ys = [p[1] for p in fg]
    bb = (max(xs) - min(xs) + 1) * (max(ys) - min(ys) + 1) / (w * h)
    m = 3
    edge = sum(1 for x, y in fg if x < m or y < m or x >= w - m or y >= h - m) / len(fg)
    return dict(bg=bg, fill=len(fg) / (w * h), bbox=bb, edge=edge, empty=False)

# backdrop limits (estimates, tune against real batches)
BD_MIN_W, BD_MIN_H, BD_ASPECT = 1024, 576, (1.3, 2.4)
BD_MAX_ALPHA, BD_MIN_STD, BD_MIN_BINS = 0.05, 12.0, 8
BD_BLANK = (6, 250)          # mean luminance outside this = blank black/white
BD_CENTRE_RATIO = 1.15       # centre std may be at most this x the edge-band std (calm centre for overlays)
BD_TEXT_STEP, BD_TEXT_BAND = 60, 0.22   # strong-step density in one row band, with a quiet frame overall

def backdrop_stats(path):
    src = Image.open(path)
    W, H = src.size
    transp = 0.0
    if "A" in src.getbands() or "transparency" in src.info:
        a = src.convert("RGBA").getchannel("A"); a.thumbnail((128, 128))
        transp = sum(1 for v in a.getdata() if v < 250) / (a.size[0] * a.size[1])
    g = src.convert("L"); g.thumbnail((256, 256))
    w, h = g.size
    d = list(g.getdata())
    n = len(d)
    mean = sum(d) / n
    std = (sum((v - mean) ** 2 for v in d) / n) ** 0.5
    bins = len({v >> 3 for v in d})
    def sd(vals):
        m = sum(vals) / len(vals); return (sum((v - m) ** 2 for v in vals) / len(vals)) ** 0.5
    cx0, cx1, cy0, cy1 = w // 4, w - w // 4, h // 4, h - h // 4
    centre = [d[y * w + x] for y in range(cy0, cy1) for x in range(cx0, cx1)]
    edges = [d[y * w + x] for y in range(h) for x in range(w) if not (cx0 <= x < cx1 and cy0 <= y < cy1)]
    # text/watermark-like: horizontal strong steps concentrated in a thin row band (8 bands)
    bands = []
    for b in range(8):
        y0, y1 = b * h // 8, (b + 1) * h // 8
        hits = sum(1 for y in range(y0, y1) for x in range(w - 1)
                   if abs(d[y * w + x + 1] - d[y * w + x]) > BD_TEXT_STEP)
        bands.append(hits / ((y1 - y0) * (w - 1)))
    return dict(size=[W, H], aspect=W / H, transp=transp, mean=mean, lstd=std, bins=bins,
                centre_std=sd(centre), edge_std=sd(edges), band_max=max(bands),
                band_med=sorted(bands)[4])

def judge_backdrop(s):
    W, H = s["size"]
    if W < BD_MIN_W or H < BD_MIN_H: return f"too small ({W}x{H})"
    if not BD_ASPECT[0] <= s["aspect"] <= BD_ASPECT[1]: return f"bad aspect ({s['aspect']:.2f})"
    if s["transp"] > BD_MAX_ALPHA: return f"transparent ({s['transp']:.2f})"
    if s["mean"] < BD_BLANK[0] or s["mean"] > BD_BLANK[1]: return f"blank (mean {s['mean']:.0f})"
    if s["lstd"] < BD_MIN_STD or s["bins"] < BD_MIN_BINS: return f"near-uniform (std {s['lstd']:.1f}, bins {s['bins']})"
    if s["centre_std"] > BD_CENTRE_RATIO * s["edge_std"] + 1: return "busy centre"
    if s["band_max"] > BD_TEXT_BAND and s["band_med"] < 0.04: return f"text/watermark-like band ({s['band_max']:.2f})"
    return None

def judge(s, mode):
    if s["empty"]: return "empty"
    if mode == "fx" and s["bg"] > 30: return f"background not black ({s['bg']})"
    if s["edge"] > 0.02: return f"subject touches edge ({s['edge']:.2f})"
    if s["fill"] < 0.015: return f"too small ({s['fill']:.3f})"
    if s["fill"] > (0.6 if mode == "fx" else 0.8): return f"fills frame ({s['fill']:.2f})"
    return None

def main(argv):
    if len(argv) < 3 or argv[1] not in ("fx", "hero", "backdrop"):
        print(__doc__); return 2
    mode, d = argv[1], argv[2]
    keep = int(argv[argv.index("--keep") + 1]) if "--keep" in argv else 0
    files = sorted(f for f in os.listdir(d) if f.lower().endswith(".png"))
    res = []
    for f in files:
        if mode == "backdrop":
            s = backdrop_stats(os.path.join(d, f)); why = judge_backdrop(s)
            res.append(dict(file=f, ok=why is None, why=why, fill=0.2, **s)); continue
        s = stats(os.path.join(d, f), mode); why = judge(s, mode)
        res.append(dict(file=f, ok=why is None, why=why, **s))
    passed = [r for r in res if r["ok"]]
    if keep:
        key = (lambda r: -r["lstd"]) if mode == "backdrop" else (lambda r: abs(r["fill"] - 0.2))
        passed = sorted(passed, key=key)[:keep]
    for r in res:
        print(("PASS " if r in passed else "FAIL ") + r["file"] + ("" if r["ok"] else "  " + r["why"]))
    print(f"{len(passed)}/{len(res)} pass")
    if "--json" in argv:
        json.dump(dict(pass_=[r["file"] for r in passed], all=res), open(argv[argv.index("--json") + 1], "w"), indent=1)
    return 0

if __name__ == "__main__":
    sys.exit(main(sys.argv))
