# Soft re-matte of public/assets/img/map/rokcoreLarge.png (legacy 400x400 showcase bitmap, shown ~900 px tall at 2560x1440):
# drops the faint olive/grey speckle and fog wisps (alpha < FLOOR), feathers the silhouette, replaces the light/olive edge ring
# with colour pulled from the solid interior (defringe), and fades the last rows so the base has no hard cut at the image bottom.
# Subject pixels (alpha >= 0.98 and not within the edge ring) are untouched. Deterministic.
#   ~/claudetmp/venv-pil/bin/python -I tools/assets/matte-showcase-large.py [--src FILE] [--out FILE] [--measure]
import argparse
import numpy as np
from PIL import Image
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
TARGET = ROOT / "public/assets/img/map/rokcoreLarge.png"
SOURCE_COPY = ROOT / "tools/assets/matte-showcase-large.rokcore.source.png"  # pristine original, reruns are idempotent
FLOOR = 0.30        # alpha below this is speckle, removed
SIGMA = 0.9         # feather, source px
LO, HI = 0.25, 0.85
RING = 2.0          # px: defringe radius
FADE_ROWS = 8       # bottom rows faded to transparent


def blurf(ch, sigma):
    r = int(sigma * 3 + 0.5)
    k = np.exp(-(np.arange(-r, r + 1) ** 2) / (2.0 * sigma * sigma)).astype(np.float32)
    k /= k.sum()
    p = np.pad(ch.astype(np.float32), r, mode="edge")
    p = sum(k[i] * p[:, i:i + ch.shape[1]] for i in range(2 * r + 1))
    return sum(k[i] * p[i:i + ch.shape[0], :] for i in range(2 * r + 1))


def erode(m, n):
    for _ in range(n):
        p = np.pad(m, 1, constant_values=False)
        m = m & p[:-2, 1:-1] & p[2:, 1:-1] & p[1:-1, :-2] & p[1:-1, 2:]
    return m


def matte(rgba):
    rgb = rgba[..., :3].astype(np.float32)
    a = rgba[..., 3].astype(np.float32) / 255.0
    a = np.where(a < FLOOR, 0, a)
    af = blurf(a, SIGMA)
    a2 = np.clip((af - LO) / (HI - LO), 0, 1)
    a2 = a2 * a2 * (3 - 2 * a2)
    fade = np.ones(a.shape, np.float32)
    fade[-FADE_ROWS:] = np.linspace(1, 0, FADE_ROWS + 1, dtype=np.float32)[1:, None]
    a2 = a2 * fade
    core = erode(a >= 0.98, int(RING))           # trusted interior colour
    w = blurf(core.astype(np.float32), 2.5)
    col = np.stack([blurf(rgb[..., c] * core, 2.5) for c in range(3)], -1) / np.maximum(w[..., None], 1e-3)
    ring = (a2 > 0) & ~core & (w > 0.02)
    # keep the darker of original and interior colour so the ring never gets lighter than the art's own outline
    out_rgb = np.where(ring[..., None], np.minimum(col, rgb), rgb)
    return np.dstack([np.clip(out_rgb, 0, 255), a2 * 255]).round().astype(np.uint8)


def measure(rgba, bg=(20, 20, 24)):
    """edge-ring luma over a dark backdrop (pixels with 0<alpha<1 or touching them), and alpha edge softness (share of partial alpha)."""
    a = rgba[..., 3] / 255.0
    comp = rgba[..., :3] * a[..., None] + np.array(bg) * (1 - a[..., None])
    luma = comp @ np.array([0.2126, 0.7152, 0.0722])
    edge = (a > 0.02) & (a < 0.98)
    ring = edge | (erode(a >= 0.98, 1) == False) & (a >= 0.98) & (np.pad(edge, 1)[:-2, 1:-1] | np.pad(edge, 1)[2:, 1:-1] | np.pad(edge, 1)[1:-1, :-2] | np.pad(edge, 1)[1:-1, 2:])
    gy, gx = np.gradient(a)
    g = np.hypot(gx, gy)
    return dict(ring_px=int(ring.sum()), ring_luma=float(luma[ring].mean()), partial_alpha_px=int(edge.sum()),
                speckle_px=int(((a > 0.02) & (a < 0.3)).sum()), mean_edge_grad=float(g[g > 0.02].mean()))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", type=Path, default=SOURCE_COPY)
    ap.add_argument("--out", type=Path, default=TARGET)
    ap.add_argument("--measure", action="store_true")
    args = ap.parse_args()
    if not args.src.exists():
        raise SystemExit(f"missing pristine source {args.src}")
    src = np.asarray(Image.open(args.src).convert("RGBA"))
    out = matte(src)
    if args.measure:
        print("before", measure(src.astype(np.float32)))
        print("after ", measure(out.astype(np.float32)))
    Image.fromarray(out, "RGBA").save(args.out, optimize=True)
    print(args.out, out.shape)


if __name__ == "__main__":
    main()
