# Soft re-matte of the Echo rig body part (imgWorkArea/rigs/echo/parts/body.png): removes the hard stair-stepped 1-px alpha edge and
# the semi-transparent dark notch at the top rim, so the baked sprite reads clean on dark air floors. Deterministic, no randomness.
# Echo keeps its original design (originals beat redesigns); only alpha at the silhouette and edge colour change, interior RGB untouched.
# Wispera needs no pass: its source part already has a soft gradient alpha (checked 2026-12-16, see the idea file).
#   ~/claudetmp/venv-pil/bin/python -I tools/assets/matte-echo-body.py [--src FILE] [--out FILE]
# After a run: corepack pnpm assets:bake && corepack pnpm assets:sheets (updates bake.lock.json, sheets and map strips).
import argparse
import numpy as np
from PIL import Image, ImageFilter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
BODY = ROOT / "imgWorkArea/rigs/echo/parts/body.png"
SOURCE_COPY = ROOT / "tools/assets/matte-echo-body.source.png"  # pristine original, so reruns are idempotent

NOTCH_ROWS = 80      # top rim band (source px) where the notch lives
NOTCH_COLS = (195, 305)  # columns of the notch (keeps the top-right curl from being bridged)
FEATHER_SIGMA = 1.2  # alpha feather, source px (the bake downsamples 2x)
LO, HI = 0.10, 0.80  # blurred-alpha ramp: below LO transparent, above HI opaque


def blurf(ch, sigma):
    """Separable Gaussian on a float array (edge-replicated), deterministic."""
    r = int(sigma * 3 + 0.5)
    k = np.exp(-(np.arange(-r, r + 1) ** 2) / (2.0 * sigma * sigma)).astype(np.float32)
    k /= k.sum()
    p = np.pad(ch.astype(np.float32), r, mode="edge")
    p = sum(k[i] * p[:, i:i + ch.shape[1]] for i in range(2 * r + 1))
    return sum(k[i] * p[i:i + ch.shape[0], :] for i in range(2 * r + 1))


def matte(rgba):
    rgb = rgba[..., :3].astype(np.float32)
    a = rgba[..., 3].astype(np.float32) / 255.0
    h, w = a.shape
    # 1. fill the top-rim notch: closed body mask holes and the translucent plateau inside the closed mask become solid
    m = Image.fromarray(((a >= 0.55) * 255).astype(np.uint8))
    closed = m.filter(ImageFilter.MaxFilter(21)).filter(ImageFilter.MinFilter(21))
    closed = np.asarray(closed) > 127
    band = np.zeros_like(closed)
    band[:NOTCH_ROWS, NOTCH_COLS[0]:NOTCH_COLS[1]] = True
    fill = closed & band & (a < 0.92)
    a = np.where(fill, np.maximum(a, 0.92), a)
    # 2. feather the silhouette
    af = blurf(a, FEATHER_SIGMA)
    a2 = np.clip((af - LO) / (HI - LO), 0, 1)
    a2 = a2 * a2 * (3 - 2 * a2)  # smoothstep
    # 3. edge colour: premultiplied blur of the solid colour, so no dark matte bleeds in; interior (a>=0.98 and a2>=0.98) untouched
    solid = (a >= 0.98).astype(np.float32)
    wsum = blurf(solid, 2.0)
    col = np.stack([blurf(rgb[..., c] / 255.0 * solid, 2.0) for c in range(3)], -1) * 255.0
    col = col / np.maximum(wsum[..., None], 1e-3)
    edge = ((a < 0.98) | (a2 < 0.98)) & (wsum > 0.02)
    # where the original had real (non-notch) colour, keep a mix so the curl shading survives
    keep = rgb * (a > 0.5)[..., None] + col * (a <= 0.5)[..., None]
    keep = np.where(fill[..., None], col, keep)
    out_rgb = np.where(edge[..., None], keep, rgb)
    return np.dstack([np.clip(out_rgb, 0, 255), a2 * 255]).round().astype(np.uint8)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", type=Path, default=SOURCE_COPY)
    ap.add_argument("--out", type=Path, default=BODY)
    args = ap.parse_args()
    if not args.src.exists():
        raise SystemExit(f"missing pristine source {args.src} (copy the original body.png there first)")
    out = matte(np.asarray(Image.open(args.src).convert("RGBA")))
    Image.fromarray(out, "RGBA").save(args.out, optimize=True)
    print(args.out, out.shape)


if __name__ == "__main__":
    main()
