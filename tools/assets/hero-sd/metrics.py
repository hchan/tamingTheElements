"""Look metrics for a hero portrait or baked frame (HA1): is the painted detail there, does it fill the box, is it dark-rimmed.

  python -I tools/assets/hero-sd/metrics.py <rgba.png> [...]

Prints JSON per file: lapDetail (mean |Laplacian| of luminance inside the silhouette, frame normalised to 80 px; portrait rigs
sit at .32-.65), bboxFill (long axis / box, reference .66-.82 for baked frames), meanLum, glowShare (luminance > .75 inside the
silhouette) and edgeDarker (the 2 px edge band is darker than the body mean). numpy + Pillow only.
"""
import json
import sys

import numpy as np
from PIL import Image


def metrics(img):
    im = img.convert("RGBA")
    a = np.asarray(im)[..., 3] > 127
    rgb = np.asarray(im.convert("RGB")).astype(np.float32) / 255.0
    lum = 0.2126 * rgb[..., 0] + 0.7152 * rgb[..., 1] + 0.0722 * rgb[..., 2]
    ys, xs = np.nonzero(a)
    if not len(xs):
        return {"empty": True}
    h, w = a.shape
    bw, bh = xs.max() + 1 - xs.min(), ys.max() + 1 - ys.min()
    small = np.asarray(Image.fromarray((lum * 255).astype(np.uint8)).resize((80, 80), Image.LANCZOS)).astype(np.float32) / 255.0
    sa = np.asarray(Image.fromarray((a * 255).astype(np.uint8)).resize((80, 80), Image.BOX)) > 200
    lap = np.abs(-4 * small[1:-1, 1:-1] + small[:-2, 1:-1] + small[2:, 1:-1] + small[1:-1, :-2] + small[1:-1, 2:])
    inner = sa[1:-1, 1:-1]
    # edge band: silhouette minus its 2 px erosion, at full resolution
    er = a.copy()
    for _ in range(2):
        er = er & np.roll(er, 1, 0) & np.roll(er, -1, 0) & np.roll(er, 1, 1) & np.roll(er, -1, 1)
    band = a & ~er
    return {
        "lapDetail": round(float(lap[inner].mean()) * 8.0, 3) if inner.any() else 0.0,
        "bboxFill": round(float(max(bw / w, bh / h)), 3),
        "meanLum": round(float(lum[a].mean()), 3),
        "glowShare": round(float((lum[a] > 0.75).mean()), 3),
        "edgeDarker": bool(band.any() and lum[band].mean() < lum[er].mean()) if er.any() else False,
    }


def main():
    for p in sys.argv[1:]:
        print(json.dumps({p: metrics(Image.open(p))}))


if __name__ == "__main__":
    sys.exit(main())
