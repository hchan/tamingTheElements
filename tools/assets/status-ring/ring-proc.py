"""CPU-drawn 128x128 RGBA status-ring plates (speed, plus slow/tide twins) for the GPU probe comparison.
Run from the worktree root: ~/claudetmp/venv/bin/python -I tools/assets/status-ring/ring-proc.py
Output: .scratch/status-ring/cpu/{speed,slow,tide}.png. Reuses blur/noise/grain/over helpers of tools/assets/loop-proc/gen.py.
One thick band, no faces, muted element colours (STATUS_LOOKS: speed 8f9a6a, slow 6f8296, tide 5f7f86), 2 px dark rim.
"""
import importlib.util, math, os
import numpy as np
from PIL import Image
ROOT = os.getcwd()
spec = importlib.util.spec_from_file_location("lp", os.path.join(ROOT, "tools/assets/loop-proc/gen.py"))
lp = importlib.util.module_from_spec(spec); spec.loader.exec_module(lp)
S, XX, YY = lp.S, lp.XX, lp.YY
DX, DY = XX - 63.5, YY - 63.5
R = np.sqrt(DX * DX + DY * DY); ANG = np.arctan2(DY, DX)
def sstep(x, a, b): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def angd(a, b): return (a - b + math.pi) % (2 * math.pi) - math.pi

def finish(rgb, a, rng):
    g = lp.grain(rng, 0.12)[..., None]
    rgb = np.clip(rgb * g, 0, 255); a = np.clip(a, 0, 1)
    edge = sstep(R, 58, 63) ; a = a * (1 - edge)          # corners and rim fade to 0
    return lp.to_img(rgb, a)

def speed(rng):
    # 3 thick arcs, each with a bright head and a soft pale wake trailing behind (clockwise travel)
    mid, hw = 47.0, 9.0
    rgb, a = lp.blank()
    band = np.exp(-((R - mid) / (hw * 1.15)) ** 4)           # flat-topped thick band
    cover = np.zeros((S, S), np.float32); wake = np.zeros((S, S), np.float32)
    for k in range(3):
        head = k * 2 * math.pi / 3 + 0.4
        behind = angd(head, ANG) % (2 * math.pi)             # angle behind head, 0..2pi
        body = (behind < 1.75) * sstep(behind, 0.0, 0.08) * (1 - sstep(behind, 1.3, 1.75))
        cover = np.maximum(cover, body)
        wake = np.maximum(wake, np.exp(-behind / 1.4) * (behind < 2.09) * 0.6)
    thick = 1 + 0.25 * np.sin(ANG * 3)                      # slight swell
    arc = cover * np.exp(-((R - mid) / (hw * thick * 1.1)) ** 4)
    wk = wake * np.exp(-((R - mid) / (hw * 1.6)) ** 2)
    n = 0.75 + 0.5 * lp.noise(rng, 5)
    # dark rim: ring of darkness just outside the arc edge
    rim = np.clip(np.exp(-((R - (mid + hw * 1.25)) / 1.8) ** 2) + np.exp(-((R - (mid - hw * 1.25)) / 1.8) ** 2), 0, 1) * np.clip(cover * 1.2, 0, 1)
    rgb, a = lp.over(rgb, a, (150, 158, 128), lp.blur(wk, 1.5) * n)
    rgb, a = lp.over(rgb, a, (38, 42, 32), rim * 0.9)
    core = (0.8 + 0.5 * (1 - sstep(np.abs(R - mid), 0, hw))[..., None] * 0)  # placeholder keeps shapes simple
    col = np.stack([176 * n, 184 * n, 150 * n], -1)
    rgb, a = lp.over(rgb, a, col, arc * 0.97)
    return finish(rgb, a, rng)

def slow(rng):
    mid, hw = 46.0, 11.0
    rgb, a = lp.blank()
    r = R.copy()
    for d in (math.pi / 2 - 0.9, math.pi / 2, math.pi / 2 + 0.9):   # drip notches pointing down (y down)
        r = r - 9 * np.exp(-(angd(ANG, d) / 0.12) ** 2) * (R > mid)
    band = np.exp(-((r - mid) / hw) ** 4) * (0.8 + 0.2 * np.sin(ANG * 5))
    n = 0.7 + 0.6 * lp.noise(rng, 4)
    rim = np.exp(-((r - (mid + hw * 1.1)) / 1.6) ** 2) * np.clip(band * 2, 0, 1)
    rgb, a = lp.over(rgb, a, (30, 38, 46), rim * 0.9)
    rgb, a = lp.over(rgb, a, np.stack([118 * n, 138 * n, 156 * n], -1), band * 0.95)
    return finish(rgb, a, rng)

def tide(rng):
    rgb, a = lp.blank(); n = 0.7 + 0.6 * lp.noise(rng, 4)
    for mid, ph, hw in ((51.0, 0.0, 5.5), (39.0, 1.0, 5.5)):
        rr = mid + 3.5 * np.sin(ANG * 8 + ph)
        band = np.exp(-((R - rr) / hw) ** 4)
        foam = np.exp(-((R - (rr + hw * 0.7)) / 1.5) ** 2) * (0.5 + 0.5 * np.sin(ANG * 8 + ph + 1.2)) * band
        rim = np.exp(-((R - (rr + hw * 1.2)) / 1.5) ** 2) * np.clip(band * 2, 0, 1)
        rgb, a = lp.over(rgb, a, (22, 36, 40), rim * 0.9)
        rgb, a = lp.over(rgb, a, np.stack([78 * n, 118 * n, 122 * n], -1), band * 0.95)
        rgb, a = lp.over(rgb, a, (210, 224, 218), np.clip(foam, 0, 1) * 0.85)
    return finish(rgb, a, rng)

if __name__ == "__main__":
    out = os.path.join(ROOT, ".scratch/status-ring/cpu"); os.makedirs(out, exist_ok=True)
    for nm, fn in (("speed", speed), ("slow", slow), ("tide", tide)):
        im = fn(np.random.default_rng(7000 + len(nm))); assert im.size == (128, 128); im.save(os.path.join(out, nm + ".png"))
        assert im.getpixel((0, 0))[3] == 0 and im.getpixel((127, 127))[3] == 0
    print("ok")
