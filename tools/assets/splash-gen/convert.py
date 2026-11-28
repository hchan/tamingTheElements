"""Convert one approved splash backdrop PNG to WebP. Usage: python3 -I convert.py <src.png> <dst.webp> <width> <height> [options-json]
Lanczos-resizes only when the size differs (the approved picks are already 1344x768 or 1536x640). Needs Pillow.
Options (from an approval.json entry): {"darken": 0.12} dims the centre third (soft ellipse, edges untouched) by that fraction;
{"heal": [x, y, w, h]} replaces a small speck with a blurred copy of the strip just above it (source pixel coordinates)."""
import json
import sys
from PIL import Image, ImageDraw, ImageFilter

src, dst, w, h = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
opts = json.loads(sys.argv[5]) if len(sys.argv) > 5 else {}
im = Image.open(src).convert('RGB')
if 'heal' in opts:
    x, y, bw, bh = opts['heal']
    patch = im.crop((x, y - bh - 2, x + bw, y - 2)).filter(ImageFilter.GaussianBlur(2))
    im.paste(patch, (x, y))
if 'darken' in opts:
    mask = Image.new('L', im.size, 0)
    ImageDraw.Draw(mask).ellipse((im.width * 0.25, im.height * 0.15, im.width * 0.75, im.height * 0.85), fill=round(255 * float(opts['darken'])))
    mask = mask.filter(ImageFilter.GaussianBlur(im.width / 12))
    im = Image.composite(Image.new('RGB', im.size, (0, 0, 0)), im, mask)
if im.size != (w, h):
    im = im.resize((w, h), Image.LANCZOS)
im.save(dst, 'WEBP', quality=88, method=6)
