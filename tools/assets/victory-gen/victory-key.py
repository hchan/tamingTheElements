"""Install the art-director-approved roster24 victory stills (glimmaw, brazgor, kindrel, vortigal, zephra, nykra, hyalia, ouroth, umbrel, abyssor, durrok, quarrak) as transparent full-body PNGs.

Usage: python -I tools/assets/victory-gen/victory-key.py [outdir]   (default public/assets/img/victory)
Reads each source named in HEROES from tools/assets/victory-gen/provenance/ (approval and facing in provenance/approval.json, sha256 pinned in
tests/repo/victory-frames.test.ts), writes <outdir>/<hero>_victory.png. Sources are 1024x1024 on flat grey, except kindrel's, which is already a
transparent cut-out (only cropped and scaled). zephra is the CPU-warp still tools/assets/victory-warp/approved/zephra_win.png (zephra.py; sha256 in victory-warp/approval.json, copied here byte for byte). vortigal and durrok are CPU-warp stills copied byte for byte from tools/assets/victory-warp/approved/ (sha256 in victory-warp/approval.json; vortigal3.py, durrok5.py + durrok_cleanup.py). brazgor/nykra/hyalia come from the wave-B warps (wb.py, then fix.py cleaned backdrop residue; both
kept here as the record, they need the private warp workspace and are not rerun by the installer).
Steps: flood-fill the grey background from the four corners (tolerance 14), erode the matte 1 px and feather it 1 px, crop to the
body plus a 12 px margin, scale to fit the 320x314 map-portrait box (same scale class as map/glimmawLarge.png and the KO frame).
curomo, ishimi, sindarosa (GPU i2i d0.4 seed 61001) and morblass (i2i d0.5 seed 63031) are the originals' stills (sources copied byte for byte); wispera is the CPU warp w2.py (wispera_a.png, needs the private warp workspace, kept as the record; do not brighten the core). quarrak's source is tools/assets/victory-poses/quarrak/quarrak_victory.png (GPU i2i; copied byte for byte to provenance/quarrak_win.png; minor swirl on the top shell plates accepted). No flip (facings are in approval.json). Drawn only behind ?ff=roster24 (src/game/fx/victory-still.ts).
Pillow; numpy for the wispera unmix.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[3]
PROV = ROOT / "tools/assets/victory-gen/provenance"
HEROES = {
    "glimmaw": "r971-glimmaw-vic_60160_d0.35.png",
    "brazgor": "brazgor_win.png",
    "kindrel": "kindrel_win.png",
    "vortigal": "vortigal_win.png",
    "zephra": "zephra_win.png",
    "nykra": "nykra_win.png",
    "hyalia": "hyalia_win.png",
    "ouroth": "r821-ouroth-vic_59822_d0.45.png",
    "umbrel": "r805-umbrel-victory_58210_d0.5.png",
    "abyssor": "r842-abyssor-vic_61100_d0.4.png",
    "durrok": "durrok_win.png",
    "quarrak": "quarrak_win.png",
    "curomo": "v-curomo_61001_d0.4.png",
    "ishimi": "v-ishimi_61001_d0.4.png",
    "sindarosa": "v-sindarosa_61001_d0.4.png",
    "morblass": "v3-morblass_63031_d0.5.png",
    "wispera": "wispera_win.png",
}
TOL, MARGIN, BOX = 14, 12, (320, 314)
KEY = (255, 0, 255)
POCKETS = True
# per-hero flatness tolerance for the enclosed-pocket seeds (default 3): hazy pockets (soft fog behind a coil) need more
POCKET_TOL = {"ouroth": 12, "umbrel": 12, "abyssor": 12}
# per-hero flood tolerance (default TOL): quarrak's grey ground-shadow haze and the grey sliver between the tail spikes need 30
HERO_TOL = {"quarrak": 30}


def key(src: Image.Image, pocket_tol: int = 3, tol: int = TOL) -> Image.Image:
    rgb = src.convert("RGB")
    flood = rgb.copy()
    for xy in ((0, 0), (rgb.width - 1, 0), (0, rgb.height - 1), (rgb.width - 1, rgb.height - 1)):
        ImageDraw.floodfill(flood, xy, KEY, thresh=tol)
    # enclosed pockets (between legs, inside a tail loop) are unreachable from the corners: seed from perfectly flat patches
    # of the corner colour (painted subject areas are never that flat) on a coarse grid
    bg = rgb.getpixel((0, 0))
    if POCKETS:
        for y in range(4, rgb.height - 4, 6):
            for x in range(4, rgb.width - 4, 6):
                if flood.getpixel((x, y)) != KEY and all(max(abs(a - b) for a, b in zip(rgb.getpixel((x + dx, y + dy)), bg)) <= pocket_tol for dx, dy in ((-3, 0), (3, 0), (0, -3), (0, 3), (0, 0))):
                    ImageDraw.floodfill(flood, (x, y), KEY, thresh=tol)
    # flooded background equals KEY (difference 0); everything else is body
    matte = ImageChops.difference(flood, Image.new("RGB", rgb.size, KEY)).convert("L").point(lambda v: 0 if v == 0 else 255)
    matte = matte.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
    out = rgb.convert("RGBA")
    out.putalpha(matte)
    return out


# wispera only: the source sits on flat grey (128), so key_wispera unmixes it (smallest alpha that keeps the foreground in gamut, colour un-premultiplied)
# instead of a hard grey matte: no grey disc and no hard-edged fins, a soft blue-white glow. The dark storm cloud is thinned by k; the core is not brightened.
WISPERA_BALL = (512, 525, 155)  # centre x, y and radius in the 1024 source


WISPERA_BG = 128.0  # the source sits on flat grey (128,128,128)
WISPERA_K = 0.3  # art-director APPROVE 2026-11-29 (k 0.5 left a faint dark smudge halo on lighter backgrounds); 0.5 is the alternate
WISPERA_T0 = 0.06  # soft alpha threshold (about 8 grey levels)
WISPERA_INNER = 0.8  # opaque ball radius as a fraction of WISPERA_BALL radius


def key_wispera(src: Image.Image, k: float = WISPERA_K, t0: float = WISPERA_T0, inner_r: float = WISPERA_INNER) -> Image.Image:
    """Known-background unmix: smallest alpha keeping the foreground in gamut, then un-premultiplied colour (keys and despills in one step)."""
    c = np.asarray(src.convert("RGB")).astype(np.float32)
    bg = WISPERA_BG
    a_min = np.maximum(np.clip((c - bg) / (255 - bg), 0, None), np.clip((bg - c) / bg, 0, None)).max(axis=2)
    f = np.clip(bg + (c - bg) / np.maximum(a_min, 1e-6)[..., None], 0, 255)
    a = np.clip((a_min - t0) / (1 - t0), 0, 1)
    lum = c @ np.array([0.299, 0.587, 0.114], np.float32)
    a *= k + (1 - k) * np.clip((lum - 96) / 32, 0, 1)  # thin the dark storm cloud, keep core, bolts and glow
    cx, cy, r = WISPERA_BALL
    inner = Image.new("L", src.size, 0)
    ImageDraw.Draw(inner).ellipse((cx - inner_r * r, cy - inner_r * r, cx + inner_r * r, cy + inner_r * r), fill=255)
    m = np.asarray(inner.filter(ImageFilter.GaussianBlur(1.5))).astype(np.float32) / 255
    a = np.maximum(a, m)  # ball interior stays opaque with the source pixels (no hole at the rust speck, core not brightened)
    f = f * (1 - m[..., None]) + c * m[..., None]
    return Image.fromarray(np.dstack([f, a * 255]).round().astype(np.uint8), "RGBA")


def install(hero: str, out_dir: Path) -> None:
    src = Image.open(PROV / HEROES[hero])
    im = src.convert("RGBA") if "A" in src.getbands() else key_wispera(src) if hero == "wispera" else key(src, POCKET_TOL.get(hero, 3), HERO_TOL.get(hero, TOL))
    box = im.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
    if box is None:
        raise SystemExit(f"{hero}: empty matte")
    im = im.crop((max(box[0] - MARGIN, 0), max(box[1] - MARGIN, 0), min(box[2] + MARGIN, im.width), min(box[3] + MARGIN, im.height)))
    s = min(BOX[0] / im.width, BOX[1] / im.height)
    im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    path = out_dir / f"{hero}_victory.png"
    im.save(path, optimize=True)
    print(f"wrote {path} {im.size}")


def main(argv: list[str]) -> None:
    out_dir = Path(argv[1]) if len(argv) > 1 else ROOT / "public/assets/img/victory"
    out_dir.mkdir(parents=True, exist_ok=True)
    for hero in HEROES:
        install(hero, out_dir)


if __name__ == "__main__":
    main(sys.argv)
