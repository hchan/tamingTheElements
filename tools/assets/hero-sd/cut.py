"""Cut a chosen SDXL painting into the 400x400 RGBA portrait the portrait-rig expects (HA1).

  python -I tools/assets/hero-sd/cut.py <hero> <painting.png> [--out portrait-400.png] [--fill 0.9] [--mask PATH|auto]

--mask auto (default) keys the border-connected background instead of using a block-in silhouette: pixels within 28 of the key
grey that connect to the image border are background; the largest remaining component (holes filled) is the body. A path uses
that mask (e.g. blockin-B/mask.png) dilated ~2%. <out>.transform.json records {x0,y0,s,px,py,W,H,fill,feet_frac}: rig pivots
must be derived from it, never from the prototype's numbers.

Alpha = the silhouette, minus pixels that still look like the flat key grey, feathered
1-2 px. Edge colours are bled inward and the outer 2 px are darkened ~25% (a dark rim keeps the matte from haloing on bright
stages). The body is scaled so its long axis fills --fill of the box, centred, feet on the brief's feet line, facing right.
numpy + Pillow only.
"""
import argparse
import json
import os
import sys

import numpy as np
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, "../../.."))
OUT = 400


def hex_rgb(h):
    h = h.lstrip("#")
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], dtype=np.float32)


def border_body_mask(dist, thresh=28.0):
    """Body = not (near-background connected to the border); largest component, holes filled."""
    from collections import deque
    H, W = dist.shape
    near = dist < thresh
    bgm = np.zeros((H, W), bool)
    dq = deque()
    for y, x in [(y, x) for y in (0, H - 1) for x in range(W)] + [(y, x) for x in (0, W - 1) for y in range(H)]:
        if near[y, x] and not bgm[y, x]:
            bgm[y, x] = True
            dq.append((y, x))
    while dq:
        y, x = dq.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < H and 0 <= nx < W and near[ny, nx] and not bgm[ny, nx]:
                bgm[ny, nx] = True
                dq.append((ny, nx))
    # everything not background is body or an enclosed hole; keep the largest 4-connected piece (enclosed holes stay inside it)
    fg = ~bgm
    lab = np.zeros((H, W), np.int32)
    best, best_n, n = 0, 0, 0
    for y0, x0 in zip(*np.nonzero(fg)):
        if lab[y0, x0]:
            continue
        n += 1
        lab[y0, x0] = n
        dq.append((y0, x0))
        cnt = 0
        while dq:
            y, x = dq.popleft()
            cnt += 1
            for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                ny, nx = y + dy, x + dx
                if 0 <= ny < H and 0 <= nx < W and fg[ny, nx] and not lab[ny, nx]:
                    lab[ny, nx] = n
                    dq.append((ny, nx))
        if cnt > best_n:
            best, best_n = n, cnt
    return Image.fromarray(((lab == best) * 255).astype(np.uint8))


def cut(painting, mask, bg, fill=0.9, feet_frac=0.94, info=None):
    W, H = painting.size
    k = max(3, (int(W * 0.02) // 2) * 2 + 1)
    rgb = np.asarray(painting.convert("RGB")).astype(np.float32)
    dist = np.sqrt(((rgb - bg) ** 2).sum(-1))
    if mask is None:
        m = border_body_mask(dist)
    else:
        m = mask.convert("L").resize((W, H), Image.LANCZOS).filter(ImageFilter.MaxFilter(k))
    keyed = np.clip((dist - 10.0) / 22.0, 0.0, 1.0)  # near-grey = background, 0..1
    a = (np.asarray(m).astype(np.float32) / 255.0) * keyed
    a = np.asarray(Image.fromarray((a * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32) / 255.0
    solid = a > 0.5
    # bleed: replace colour of weak-alpha pixels by the mean of nearby solid pixels (box blur of premultiplied colour)
    pre = rgb * solid[..., None]
    num = np.stack([np.asarray(Image.fromarray(pre[..., c].clip(0, 255).astype(np.uint8)).filter(ImageFilter.BoxBlur(6))) for c in range(3)], -1).astype(np.float32)
    den = np.asarray(Image.fromarray((solid * 255).astype(np.uint8)).filter(ImageFilter.BoxBlur(6))).astype(np.float32) / 255.0
    bled = num / np.maximum(den[..., None], 1e-3)
    rgb = np.where(solid[..., None], rgb, np.where(den[..., None] > 0.01, bled, rgb))
    # darken the outer 2 px of the body
    inner = np.asarray(Image.fromarray((solid * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(5))) > 127
    rim = solid & ~inner
    rgb = np.where(rim[..., None], rgb * 0.75, rgb)
    rgba = np.dstack([rgb.clip(0, 255), a * 255]).astype(np.uint8)
    img = Image.fromarray(rgba, "RGBA")
    ys, xs = np.nonzero(a > 0.5)
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    body = img.crop((x0, y0, x1, y1))
    s = fill * OUT / max(body.width, body.height)
    body = body.resize((max(1, round(body.width * s)), max(1, round(body.height * s))), Image.LANCZOS)
    canvas = Image.new("RGBA", (OUT, OUT), (0, 0, 0, 0))
    px = (OUT - body.width) // 2
    py = min(round(OUT * feet_frac) - body.height, OUT - body.height)
    canvas.alpha_composite(body, (px, max(0, py)))
    if info is not None:
        info.update({"x0": int(x0), "y0": int(y0), "s": float(s), "px": int(px), "py": int(max(0, py)), "W": W, "H": H,
                     "fill": fill, "feet_frac": feet_frac, "bodyW": int(body.width), "bodyH": int(body.height)})
    return canvas


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("hero")
    ap.add_argument("painting")
    ap.add_argument("--out", default=None)
    ap.add_argument("--fill", type=float, default=0.9)
    ap.add_argument("--mask", default="auto", help="auto (border-connected key) or a mask.png path")
    ap.add_argument("--work", default=os.path.join(ROOT, "imgWorkArea/hero-sd"))
    a = ap.parse_args()
    brief = json.load(open(os.path.join(HERE, "briefs", a.hero + ".json")))
    mask = None if a.mask == "auto" else Image.open(a.mask)
    out = a.out or os.path.join(a.work, a.hero, "portrait-400.png")
    info = {}
    cut(Image.open(a.painting), mask, hex_rgb(brief.get("bg", "#808080")), a.fill, info=info).save(out)
    with open(os.path.splitext(out)[0] + ".transform.json", "w") as f:
        json.dump(info, f, indent=1)
    print("cut %s -> %s" % (a.hero, out))


if __name__ == "__main__":
    sys.exit(main())
