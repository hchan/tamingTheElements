"""Kindrel cinderSpray loop from the art-director-approved still r1012 (CPU only, deterministic, no generation).

Source: tools/assets/loop-proc/sources/cinder-r1012-101021.png (approval: sources/cinder-r1012-approval.json, 2026-11-29,
"approved for keying only"). Keying per the approval conditions: crop bbox x40-500,y140-370, luminance key with gamma/gain
boost, 1 px dilate/bloom so embers survive at 40-60 px, cream/white specks tinted toward ember orange, scaled up 2x
(920x460 body, forward = right). The 8-frame flicker strip is CPU jitter of that body: per frame an integer-LCG sub-pixel
shift, a small scale pulse and a per-ember brightness flicker (frame 0 is the unjittered body, the rightward drift is kept).
Installs public/assets/img/fx/loop/cinderSprayLoop.png (8 x 160x160, the size the manifest row and projectile-view.ts expect)
and writes tools/assets/loop-proc/cinder-r1012.json (sha256 pins, tests/repo/cinder-spray-loop.test.ts).

Run: ~/claudetmp/venv/bin/python -I tools/assets/loop-proc/cinder_r1012.py   (from the worktree root)
"""
import hashlib
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[3]
HERE = ROOT / "tools/assets/loop-proc"
SRC = HERE / "sources/cinder-r1012-101021.png"
OUT = ROOT / "public/assets/img/fx/loop/cinderSprayLoop.png"
N, F = 8, 160
CROP = (40, 140, 500, 370)
BODY = ((CROP[2] - CROP[0]) * 2, (CROP[3] - CROP[1]) * 2)  # 920 x 460


def sha(p: Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()


def key_body() -> Image.Image:
    """Cropped, luminance-keyed, boosted, orange-tinted, dilated RGBA body at 2x (920x460)."""
    a = np.asarray(Image.open(SRC).convert("RGB").crop(CROP), np.float32) / 255.0
    lum = a.max(axis=2)
    m = np.clip(np.clip((lum - 0.06) / 0.94, 0, 1) ** 0.6 * 2.2, 0, 1)  # gamma/gain boost
    col = a / np.maximum(lum[..., None], 1e-3)  # un-premultiplied colour, no dark halo
    sat = col.max(axis=2) - col.min(axis=2)  # tint toward ember orange: off-hue (pink, purple, cream) pixels go fully orange,
    w = np.clip(1.0 - sat / 0.35, 0, 1)[..., None]  # saturated orange keeps its own hue; hot cores lean yellow
    hot = np.clip((lum[..., None] - 0.6) / 0.4, 0, 1) * 0.5
    ember = np.array([1.0, 0.5, 0.12], np.float32) * (1 - hot) + np.array([1.0, 0.8, 0.35], np.float32) * hot
    col = col * (1 - w) * np.array([1.0, 0.85, 0.5], np.float32) + ember * w
    al = Image.fromarray((m * 255).astype(np.uint8), "L").filter(ImageFilter.MaxFilter(3))  # 1 px dilate
    bloom = np.asarray(al.filter(ImageFilter.GaussianBlur(1.5)), np.float32) * 0.8
    alpha = np.maximum(np.asarray(al, np.float32), bloom)
    rgba = np.dstack([np.clip(col, 0, 1) * 255, alpha]).astype(np.uint8)
    return Image.fromarray(rgba, "RGBA").convert("RGBa").resize(BODY, Image.LANCZOS).convert("RGBA")


def lcg(seed: int):
    s = seed
    while True:
        s = (s * 1103515245 + 12345) & 0x7FFFFFFF
        yield (s >> 8) / float(1 << 22) - 1.0  # -1..1


def frame(body: Image.Image, i: int) -> Image.Image:
    r = lcg(1012 + i * 7919)
    w, h = body.size
    amt = 0.0 if i == 0 else 1.0
    dx, dy, sc = next(r) * 6 * amt, next(r) * 4 * amt, 1.0 + next(r) * 0.025 * amt
    g = np.array([[next(r) for _ in range(w // 46 + 1)] for _ in range(h // 46 + 1)], np.float32)
    g = np.asarray(Image.fromarray(g, "F").resize((w, h), Image.BICUBIC))  # per-ember flicker noise
    a = np.asarray(body, np.float32) / 255.0
    a[..., 3] = np.clip(a[..., 3] * (1.0 + 0.35 * amt * g), 0, 1)
    a[..., :3] = np.clip(a[..., :3] * (1.0 + 0.12 * amt * g[..., None]), 0, 1)
    im = Image.fromarray((a * 255 + 0.5).astype(np.uint8), "RGBA")
    nw, nh = int(w * sc), int(h * sc)
    im = im.convert("RGBa").resize((nw, nh), Image.LANCZOS).convert("RGBA")
    canvas = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    canvas.paste(im, (int((w - nw) / 2 + dx), int((h - nh) / 2 + dy)))
    small = canvas.convert("RGBa").resize((F, F * h // w), Image.LANCZOS).convert("RGBA")  # fit by width, centred
    fr = Image.new("RGBA", (F, F), (0, 0, 0, 0))
    fr.paste(small, (0, (F - small.size[1]) // 2))
    return fr


def main() -> None:
    body = key_body()
    strip = Image.new("RGBA", (F * N, F))
    for i in range(N):
        strip.paste(frame(body, i), (i * F, 0))
    strip.save(OUT, optimize=True)
    fr = [hashlib.sha256(strip.crop((i * F, 0, (i + 1) * F, F)).tobytes()).hexdigest() for i in range(N)]
    (HERE / "cinder-r1012.json").write_text(json.dumps({
        "note": "AI-generated in-project still r1012 (art-director approved 2026-11-29), CPU-keyed and jittered; no third-party licence.",
        "source": "tools/assets/loop-proc/sources/cinder-r1012-101021.png", "sourceSha256": sha(SRC),
        "output": "public/assets/img/fx/loop/cinderSprayLoop.png", "outputSha256": sha(OUT), "frames": N, "frame": F, "frameSha256": fr,
    }, indent=1) + "\n")
    print(f"wrote {OUT} {strip.size}")


if __name__ == "__main__":
    main()
