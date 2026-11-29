# Opaque bounding box (alpha > 16) and aspect of every hero's Large sprite, sorted by aspect;
# flags pairs within 5 percent. Feeds ideas hero-silhouette-proportions. No art changes.
# Run from the repo root: python3 -I tools/assets/sprite-aspect-audit.py
import os
from PIL import Image

IMG = "public/assets/img/"
heroes = sorted(f[:-4] for f in os.listdir(IMG + "sheets") if f.endswith(".png"))
rows = []
for h in heroes:
    im = Image.open(IMG + "map/" + h + "Large.png").convert("RGBA")
    bb = im.getchannel("A").point(lambda a: 255 if a > 16 else 0).getbbox()
    w, hh = bb[2] - bb[0], bb[3] - bb[1]
    rows.append((w / hh, h, im.size, w, hh))
rows.sort()
print("hero | cell | bbox w x h | aspect (w/h)")
for a, h, sz, w, hh in rows:
    print("%s | %dx%d | %d x %d | %.2f" % (h, sz[0], sz[1], w, hh, a))
print("clusters (every member within 5%% of the first); %d heroes" % len(rows))
i = 0
while i < len(rows):
    j = i
    while j + 1 < len(rows) and rows[j + 1][0] <= 1.05 * rows[i][0]:
        j += 1
    print("%.2f-%.2f: %s" % (rows[i][0], rows[j][0], " ".join(r[1] for r in rows[i:j + 1])))
    i = j + 1
