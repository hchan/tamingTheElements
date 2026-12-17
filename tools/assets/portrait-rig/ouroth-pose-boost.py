"""Ouroth pose boost: rebuilds the walk, cast, hurt, ko and victory source frames in imgWorkArea/sheets/ouroth/ (packed into public/assets/img/sheets/ouroth.png by `assets:sheets`) from each
direction's idle frame 0 with deterministic warps (lateral slither wave, rear-then-strike, recoil, slump, rise). Frame layout,
row order and 240 px frames are unchanged; idle, guard, dash, tagIn and walkBack are not touched. Pure numpy/PIL, no randomness.
Licence: the painting is under CreativeML Open RAIL++-M (see imgWorkArea/sheets/ouroth/license.txt); this script is repo code.
Run, then pack (re-running gives identical output because the base is the idle frame, which is never modified):
  ~/claudetmp/venv-pil/bin/python -I tools/assets/portrait-rig/ouroth-pose-boost.py && corepack pnpm assets:sheets
`assets:bake` regenerates these frames from the rig and would drop this pass; re-run this script after it.
"""
import math
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
SRC = ROOT / "imgWorkArea/sheets/ouroth"
F = 240

# per frame: (lean px at the top, vertical scale, horizontal scale, wave amplitude px, wave phase in turns, brightness)
# lean > 0 pushes the head side (east) forward.
POSES = {
    "walk": [(0, 1.0, 1.0, 5, i / 4, 1.0) for i in range(4)],
    "cast": [(-5, 1.05, 0.98, 0, 0, 1.0), (-11, 1.12, 0.96, 0, 0, 1.0), (16, 0.93, 1.04, 0, 0, 1.08), (6, 0.98, 1.0, 0, 0, 1.0)],
    "hurt": [(-9, 0.95, 1.03, 0, 0, 1.0), (-4, 0.98, 1.01, 0, 0, 1.0)],
    "ko": [(-3, 0.85, 1.06, 0, 0, 0.95), (-6, 0.68, 1.14, 0, 0, 0.88), (-8, 0.52, 1.26, 0, 0, 0.8), (-8, 0.42, 1.34, 0, 0, 0.72)],
    "victory": [(0, 1.04, 1.0, 2, 0.0, 1.0), (2, 1.09, 0.98, 2, 0.25, 1.0), (0, 1.13, 0.97, 2, 0.5, 1.0), (-2, 1.09, 0.98, 2, 0.75, 1.0)],
}
DIRS = ["E", "SE", "S", "N", "NE"]


def warp(base, lean, sy, sx, amp, phase, bright):
    a = base.astype(np.float32)
    a[..., :3] *= a[..., 3:4] / 255.0  # premultiply
    ys, xs = np.nonzero(base[..., 3] > 8)
    top, ground = int(ys.min()), int(ys.max())
    cx = (xs.min() + xs.max()) / 2.0
    out = np.zeros_like(a)
    xi = np.arange(F, dtype=np.float32)
    for y in range(F):
        ysrc = ground - (ground - y) / sy
        if ysrc < 0 or ysrc > F - 1:
            continue
        y0 = int(math.floor(ysrc))
        y1 = min(y0 + 1, F - 1)
        t = ysrc - y0
        row = a[y0] * (1 - t) + a[y1] * t
        w = min(max((ground - ysrc) / max(ground - top, 1), 0.0), 1.0)
        shift = lean * w ** 1.5 + amp * math.sin(2 * math.pi * (w * 1.25 - phase)) * w
        src = cx + (xi - cx - shift) / sx
        for c in range(4):
            out[y, :, c] = np.interp(src, xi, row[:, c], left=0, right=0)
    out[..., :3] *= bright
    alpha = np.clip(out[..., 3], 0, 255)
    rgb = np.where(alpha[..., None] > 0, out[..., :3] / np.maximum(alpha[..., None], 1) * 255.0, 0)
    return np.dstack([np.clip(rgb, 0, 255), alpha]).round().astype(np.uint8)


def fit(base, pose, margin=3):
    """Warp, then shrink the horizontal scale (0.02 steps) until the painting keeps `margin` px to every cell edge (the wide KO slump otherwise reaches the edge)."""
    lean, sy, sx, amp, phase, bright = pose
    while True:
        out = warp(base, lean, sy, sx, amp, phase, bright)
        ys, xs = np.nonzero(out[..., 3] >= 1)
        if min(xs.min(), ys.min(), F - 1 - xs.max(), F - 1 - ys.max()) >= margin or sx <= 0.5:
            return out
        sx -= 0.02


def main():
    for action, poses in POSES.items():
        for d in DIRS:
            base = np.array(Image.open(SRC / "idle" / d / "00.png").convert("RGBA"))
            for n, pose in enumerate(poses):
                Image.fromarray(fit(base, pose), "RGBA").save(SRC / action / d / f"{n:02d}.png", optimize=True)
    print("rewrote", ", ".join(POSES), "frames under", SRC)


if __name__ == "__main__":
    main()
