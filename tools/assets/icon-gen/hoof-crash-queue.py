#!/usr/bin/env python3
"""Control image and GPU queue JSON for the Hoof Crash (Nykra) ability icon. Needs Pillow only; nothing runs on the GPU here.

  python3 -B tools/assets/icon-gen/hoof-crash-queue.py .scratch/hoof
  pnpm gpu:submit .scratch/hoof/queue.json --with .scratch/hoof/control

OUTDIR must be a path relative to the working directory: the job server unpacks --with files under in/<that path>.
The queue is 8 images at 1024x1024: 4 text-to-image and 4 ControlNet canny from the drawn hoof and splash.
Style and negatives are the ones of tools/assets/hud-gen/cn-controls.py.
"""
import importlib.util
import json
import os
import sys

from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
PROMPT = "one dark teal water horse hoof stamping down hard into water, tall crown splash of pale foam and spray"


def cn_controls():
    spec = importlib.util.spec_from_file_location("cn_controls", os.path.join(HERE, "..", "hud-gen", "cn-controls.py"))
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


def control():
    """White shapes on black (the queue runner applies canny): a leg and hoof over a crown splash."""
    img = Image.new("L", (1024, 1024), 0)
    d = ImageDraw.Draw(img)
    d.polygon([(430, 170), (570, 150), (590, 430), (450, 450)], fill=255)  # cannon bone and fetlock
    d.polygon([(445, 440), (600, 420), (670, 650), (390, 670)], fill=255)  # hoof, wider at the sole
    d.line([(440, 470), (605, 450)], fill=0, width=18)  # coronet band
    for base, tip in (((250, 750), (150, 470)), ((330, 760), (290, 540)), ((690, 750), (740, 530)), ((770, 740), (890, 460))):
        d.polygon([(base[0] - 55, base[1]), tip, (base[0] + 55, base[1])], fill=255)
    for x, y, r in ((170, 390, 22), (290, 450, 16), (750, 440, 18), (870, 370, 24)):
        d.ellipse([x - r, y - r, x + r, y + r], fill=255)
    d.ellipse([180, 700, 850, 830], fill=255)
    d.ellipse([290, 715, 740, 770], fill=0)
    return img


def main():
    if len(sys.argv) != 2 or os.path.isabs(sys.argv[1]):
        sys.exit("usage: hoof-crash-queue.py OUTDIR (relative)")
    out = os.path.normpath(sys.argv[1])
    os.makedirs(os.path.join(out, "control"), exist_ok=True)
    control().save(os.path.join(out, "control", "hoof_crash.png"))
    c = cn_controls()
    jobs = [{"name": "hoof_crash_t2i", "kind": "t2i", "prompt": PROMPT, "seeds": [126101, 126102, 126103, 126104]},
            {"name": "hoof_crash_cn", "kind": "cn", "prompt": PROMPT, "control": f"in/{out}/control/hoof_crash.png",
             "seeds": [126201, 126202, 126203, 126204], "scales": [0.55]}]
    with open(os.path.join(out, "queue.json"), "w") as f:
        json.dump({"style": c.ICON_STYLE, "neg": c.ICON_NEG, "width": 1024, "height": 1024, "jobs": jobs}, f, indent=1)


if __name__ == "__main__":
    main()
