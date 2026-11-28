"""Key (generated plates) + prefilter + contact sheet for the status-ring probe (r7).
Run from the worktree root: ~/claudetmp/venv/bin/python -I tools/assets/status-ring/ring-sheet.py <fetched_out_dir>
CPU plates come from .scratch/status-ring/cpu/. Output: .scratch/status-ring/{keyed/,sheet-r7.png}. Prints prefilter pass counts.
The 'drawn ring (approx)' column is a PIL stand-in for the shipped procedural ring (status-ring.ts LOOK colours), not a render.
"""
import glob, importlib.util, math, os, sys
import numpy as np
from PIL import Image, ImageDraw
ROOT = os.getcwd(); ART = os.path.join(ROOT, "tools/assets/roster24-art"); SR = os.path.join(ROOT, ".scratch/status-ring")
def mod(n, f):
    s = importlib.util.spec_from_file_location(n, os.path.join(ART, f)); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m
key, pf = mod("key", "key.py"), mod("prefilter", "prefilter.py")
LOOKS = {"slow": (0x6f, 0x82, 0x96), "speed": (0x8f, 0x9a, 0x6a), "tide": (0x5f, 0x7f, 0x86)}
METHOD = {"speed": "haste", "slow": "freeze", "tide": "tide"}
DARK = (0x26, 0x26, 0x3C); FLOORS = {"water": (40, 64, 84), "air": (112, 120, 128), "earth": (78, 62, 44)}
def slot_of(fn):
    for s in ("slow", "speed", "tide"):
        if "_" + s + "_" in fn: return s
def regrade(im, target, amt=0.8):
    a = np.array(im).astype(np.float32) / 255.0; rgb, al = a[..., :3], a[..., 3:]
    lum = (rgb * [0.299, 0.587, 0.114]).sum(2, keepdims=True); t = np.array(target, np.float32) / 255.0
    tl = float((t * [0.299, 0.587, 0.114]).sum()); g = np.clip(t * (lum / max(tl, 1e-3)) * 0.9, 0, 1)
    return Image.fromarray((np.concatenate([rgb * (1 - amt) + g * amt, al], 2) * 255).astype(np.uint8), "RGBA")
def ring_check(im):
    """plan step 4: centre alpha, alpha mass in band, angular sectors."""
    a = np.array(im)[..., 3] / 255.0; n = a.shape[0]; yy, xx = np.mgrid[0:n, 0:n]; r = np.hypot(xx - n / 2 + .5, yy - n / 2 + .5) / n
    ang = np.arctan2(yy - n / 2 + .5, xx - n / 2 + .5); rmin, rmax = 0.2, 0.47
    centre = a[r < 0.8 * rmin].mean(); mass = (a * ((r >= rmin) & (r <= rmax))).sum() / max(a.sum(), 1e-6)
    sec = [(a * ((ang >= -math.pi + k * math.pi / 6) & (ang < -math.pi + (k + 1) * math.pi / 6) & (r > .15) & (r < .5))).sum() for k in range(12)]
    med = np.median(sec); ok = sum(s >= 0.3 * med for s in sec)
    sat = np.array(im.convert("RGB")).astype(np.float32) / 255; mx, mn = sat.max(2), sat.min(2); w = a > 0.3
    ms = float((((mx - mn) / np.maximum(mx, 1e-6))[w]).mean()) if w.any() else 0
    return centre < 0.05 and mass >= 0.7 and ok >= 10 and ms <= 0.45, f"centre {centre:.2f} mass {mass:.2f} sectors {ok}/12 sat {ms:.2f}"
def over(im, bg, size):
    im = im.resize(size, Image.LANCZOS); base = Image.new("RGBA", size, bg + (255,)); return Image.alpha_composite(base, im).convert("RGB")
def drawn(slot, size):
    k = 8; W, H = size[0] * k, size[1] * k; im = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    box = (W * .04, H * .06, W * .96, H * .94)
    if slot == "slow":
        c = (0xc9, 0xa0, 0x6a, 255)
        for i in range(14): d.arc(box, i * 25.7, i * 25.7 + 16, fill=c, width=3 * k // 2)
    elif slot == "speed":
        for i in range(3): d.arc(box, i * 120, i * 120 + 60, fill=(0xe8, 0xe4, 0xd8, 230), width=2 * k // 2)
    else:
        d.ellipse(box, outline=(0x3f, 0x8f, 0x86, 230), width=2 * k // 2); b2 = (W * .12, H * .18, W * .88, H * .82); d.ellipse(b2, outline=(0xcf, 0xe8, 0xe0, 200), width=k // 2)
    return im.resize(size, Image.LANCZOS)
def main():
    outd = os.path.join(SR, "keyed"); os.makedirs(outd, exist_ok=True); tmp = os.path.join(outd, "_onblack"); os.makedirs(tmp, exist_ok=True)
    cands = []  # (label, slot, rgba128, kind)
    for p in sorted(glob.glob(os.path.join(SR, "cpu/*.png"))):
        cands.append(("cpu_" + os.path.basename(p)[:-4], os.path.basename(p)[:-4], Image.open(p).convert("RGBA"), "cpu"))
    if len(sys.argv) > 1:
        for p in sorted(glob.glob(os.path.join(sys.argv[1], "**/*.png"), recursive=True)):
            fn = os.path.basename(p); s = slot_of(fn)
            if not s: continue
            rgb = key.load(p); big = key.key_array(METHOD[s], rgb); big = regrade(big, LOOKS[s])
            bp = os.path.join(tmp, fn); over(big, (0, 0, 0), big.size).save(bp)
            why = pf.judge(pf.stats(bp, "fx"), "fx"); big.save(os.path.join(outd, fn))
            small = big.resize((128, 128), Image.LANCZOS)
            cands.append((fn[10:-4], s, small, "PASS" if why is None else "pf-FAIL"))
            print(("PASS " if why is None else "FAIL ") + fn + ("" if why is None else "  " + why))
    npf = sum(c[3] == "PASS" for c in cands); ngen = sum(c[3] in ("PASS", "pf-FAIL") for c in cands); print(f"prefilter {npf}/{ngen} generated plates pass")
    # sheet: one row per candidate: 128 dark | 128 water | 128 air | squash 100x28 water/air/earth | squash 66x19 water | drawn(approx) 100x28
    T = 128; rowh = T + 14; cols = 3 * (T + 4) + 3 * (100 + 4) + (66 + 4) + 100
    rows = sorted(cands, key=lambda c: (c[1], c[0])); sheet = Image.new("RGB", (cols, rowh * len(rows) + 14), (58, 58, 58)); d = ImageDraw.Draw(sheet)
    d.text((2, 0), "128 dark/water/air | squash 100x28 water/air/earth | 66x19 water | shipped drawn ring (approx)", fill=(255, 255, 0))
    for i, (lab, s, im, kind) in enumerate(rows):
        y = 14 + i * rowh; ok, info = ring_check(im); d.text((2, y - 0), f"{lab} [{kind}] ring:{'ok' if ok else 'no'} {info}", fill=(255, 255, 0)); y += 12; x = 0
        for bg in (DARK, FLOORS["water"], FLOORS["air"]): sheet.paste(over(im, bg, (T, T)), (x, y)); x += T + 4
        for bg in FLOORS.values(): sheet.paste(over(im, bg, (100, 28)), (x, y + 50)); x += 104
        sheet.paste(over(im, FLOORS["water"], (66, 19)), (x, y + 50)); x += 70
        sheet.paste(over(drawn(s, (100, 28)), FLOORS["water"], (100, 28)) if False else over(drawn(s, (100, 28)), FLOORS["water"], (100, 28)), (x, y + 50))
        print(lab, kind, "ring-check", "ok" if ok else "no", info)
    p = os.path.join(SR, "sheet-r7.png"); sheet.save(p); print("sheet", p)
main()
