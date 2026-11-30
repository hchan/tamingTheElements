"""2x2 preview (init, lineart, depth, mask) of a block-in dir: python -I preview.py <dir> -> <dir>/preview.png"""
import sys
from PIL import Image
d = sys.argv[1]
ims = [Image.open(f"{d}/{n}.png").convert("RGB").resize((512, 512), Image.LANCZOS) for n in ("init", "lineart", "depth", "mask")]
out = Image.new("RGB", (1024, 1024))
for i, im in enumerate(ims):
    out.paste(im, ((i % 2) * 512, (i // 2) * 512))
out.save(f"{d}/preview.png")
