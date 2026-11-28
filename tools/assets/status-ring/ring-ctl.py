"""Controls and inits for the status-ring GPU probe (r7). 1024x1024, white edges on black.
Run from the worktree root: ~/claudetmp/venv/bin/python -I tools/assets/status-ring/ring-ctl.py
Writes .scratch/status-ring/ctl/{slow,tide}_ctl.png and .scratch/status-ring/init/{haste_45502,freeze_45801}_onblack.png
(the inits are the approved plates already composited on black in .scratch/plans/ring-probe/).
"""
import math, os, shutil
from PIL import Image, ImageDraw
R = os.path.join(os.getcwd(), ".scratch")
OUT = os.path.join(R, "status-ring")
C = 512
def pt(r, a, sq=1.0): return (C + r * math.cos(a), C + r * math.sin(a) * sq)

def slow():
    im = Image.new("L", (1024, 1024), 0); d = ImageDraw.Draw(im)
    ro, ri = 400, 250
    notch = [math.pi * 0.5 - 0.7, math.pi * 0.5, math.pi * 0.5 + 0.7]  # downward drips (y down)
    for rr in (ro, ri):
        pts = []
        for i in range(361):
            a = math.radians(i); r = rr
            if rr == ro:
                for n in notch:
                    da = abs((a - n + math.pi) % (2 * math.pi) - math.pi)
                    r += 70 * math.exp(-(da / 0.07) ** 2)
            pts.append(pt(r, a))
        d.line(pts, fill=255, width=6)
    return im

def tide():
    im = Image.new("L", (1024, 1024), 0); d = ImageDraw.Draw(im)
    for base, amp, ph in ((380, 36, 0.0), (290, 30, 0.9)):
        pts = []
        for i in range(721):
            a = math.radians(i / 2); r = base + amp * math.sin(a * 8 + ph) * (0.6 + 0.4 * math.cos(a * 8 + ph) ** 2)
            pts.append(pt(r, a))
        d.line(pts, fill=255, width=6)
        # crest foam tick lines
        for k in range(8):
            a = (k / 8) * 2 * math.pi + ph / 8 + 0.2
            d.line([pt(base + amp + 4, a), pt(base + amp + 38, a + 0.08)], fill=255, width=5)
    return im

def main():
    os.makedirs(os.path.join(OUT, "ctl"), exist_ok=True); os.makedirs(os.path.join(OUT, "init"), exist_ok=True)
    slow().save(os.path.join(OUT, "ctl/slow_ctl.png")); tide().save(os.path.join(OUT, "ctl/tide_ctl.png"))
    for name, src in (("haste_45502", "onblack_fx_status_haste_r2_45502.png"), ("freeze_45801", "onblack_fx_status_freeze_r4_45801.png")):
        shutil.copy(os.path.join(R, "plans/ring-probe", src), os.path.join(OUT, f"init/{name}_onblack.png"))
    print("ok")
main()
