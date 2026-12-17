#!/usr/bin/env python3
"""Remove the baked ground shadow from public/assets/img/sheets/treenoc.png (deterministic pixel mask, numpy + Pillow only).

Why: treenoc-whole.py rigs a blurred black ellipse (shadow.png, alpha <= 110) under the tree and the packed sheet kept it, so on
the dark earth floor it reads as a pale grey patch with a halo (ideas/brainstorm/treenoc-sheet-ground-shadow-rebake.md). The arena
draws its own shadows. The body art is NOT redrawn: every pixel that is not shadow keeps its exact RGBA.

Mask: a pixel is shadow when it is semi-transparent (alpha 1..SHADOW_ALPHA_MAX), near-black (max channel <= SHADOW_RGB_MAX) and in
the foot band of the frame (row >= SHADOW_ROW_MIN). Such pixels are set to (0,0,0,0). Opaque pixels are never touched.
The sheet is packed from the per-frame sources in imgWorkArea/sheets/treenoc, so this script strips those frames (a directory is
walked for *.png; a single PNG works too), then `pnpm assets:sheets` re-packs public/assets/img/sheets/treenoc.png and refreshes the
sha256 in src/game/assets/sheets.generated.json.

Usage: python3 -I tools/assets/treenoc-shadow-strip.py [--check] [dir-or-png]  (default imgWorkArea/sheets/treenoc)
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image

SHADOW_ALPHA_MAX = 112   # shadow.png alpha peak is 110
SHADOW_RGB_MAX = 16      # shadow is pure black; brown outline antialiasing is brighter
SHADOW_ROW_MIN = 126     # foot band of the 160 px frame
BODY_TOLERANCE = 0       # opaque pixels must be unchanged exactly


def strip(a: np.ndarray) -> np.ndarray:
    al = a[..., 3].astype(int)
    mx = a[..., :3].astype(int).max(-1)
    m = (al > 0) & (al <= SHADOW_ALPHA_MAX) & (mx <= SHADOW_RGB_MAX)
    m[:SHADOW_ROW_MIN] = False
    out = a.copy()
    out[m] = 0
    return out


def semi(x: np.ndarray) -> int:
    return int(((x[..., 3] > 0) & (x[..., 3] < 255)).sum())


def main() -> int:
    args = [x for x in sys.argv[1:] if not x.startswith('--')]
    root = Path(args[0] if args else 'imgWorkArea/sheets/treenoc')
    files = [root] if root.is_file() else sorted(root.rglob('*.png'))
    n_open = n_ch = s_before = s_after = 0
    for f in files:
        a = np.array(Image.open(f).convert('RGBA'))
        out = strip(a)
        opaque = a[..., 3] == 255
        n_open += int(opaque.sum())
        n_ch += int((out[opaque] != a[opaque]).any(-1).sum())
        s_before += semi(a)
        s_after += semi(out)
        if '--check' not in sys.argv:
            Image.fromarray(out, 'RGBA').save(f, optimize=True)
    print(f'{len(files)} files: opaque {n_open} (changed {n_ch}, tolerance {BODY_TOLERANCE}); semi-transparent {s_before} -> {s_after}')
    if n_ch > BODY_TOLERANCE:
        print('body pixels changed beyond tolerance', file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
