#!/bin/sh
# Smoke check for the numpy+Pillow hero-sd scripts on a tiny synthetic image. No torch, no models.
# Usage: tools/assets/hero-sd/smoke.sh   (venv: ~/claudetmp/venvs/hero-sd, override with HERO_SD_VENV)
set -eu
case "${1-}" in
  "") ;;
  -h|--help) echo "usage: tools/assets/hero-sd/smoke.sh   (no arguments; venv: HERO_SD_VENV)"; exit 0 ;;
  *) echo "usage: tools/assets/hero-sd/smoke.sh   (no arguments)" >&2; exit 2 ;;
esac
[ "$#" -le 1 ] || { echo "usage: tools/assets/hero-sd/smoke.sh   (no arguments)" >&2; exit 2; }
HERE=$(cd "$(dirname "$0")" && pwd)
ROOT=$(cd "$HERE/../../.." && pwd)
[ -n "$ROOT" ] && [ -d "$ROOT" ] || { echo "cannot resolve repo root" >&2; exit 2; }
PY=${HERO_SD_VENV:-$HOME/claudetmp/venvs/hero-sd}/bin/python
[ -x "$PY" ] || { echo "missing venv; see README (venv section)"; exit 2; }
S="$ROOT/.scratch/hero-sd-smoke"
rm -rf "$S"; mkdir -p "$S/blockin/parts"
cat > "$S/gen.py" <<'P'
import json, sys
import numpy as np
from PIL import Image
s = sys.argv[1]
W = H = 960
img = np.full((H, W, 3), 128, np.uint8)            # key grey #808080
img[200:880, 300:660] = (180, 60, 40)               # body
img[260:300, 340:620] = (30, 30, 30)                # detail
Image.fromarray(img).save(s + "/painting.png")
names = ["torso", "head", "tail", "leg_fore_near", "leg_fore_far", "leg_hind_near", "leg_hind_far", "nose_ring"]
boxes = {"torso": (300, 660, 300, 700), "head": (560, 660, 200, 300), "tail": (300, 340, 400, 600),
         "leg_fore_near": (560, 620, 700, 880), "leg_fore_far": (500, 540, 700, 880),
         "leg_hind_near": (340, 400, 700, 880), "leg_hind_far": (420, 460, 700, 880), "nose_ring": (640, 660, 240, 260)}
for n, (x0, x1, y0, y1) in boxes.items():
    m = np.zeros((H, W), np.uint8); m[y0:y1, x0:x1] = 255
    Image.fromarray(m).save(f"{s}/blockin/parts/{n}.png")
json.dump({"canvas": [W, H], "layers": names, "bbox": [300, 200, 660, 880],
           "pivots": {"head": [600, 250]}}, open(s + "/blockin/points.json", "w"))
json.dump({"x0": 0, "y0": 0, "s": 0.4, "px": 0, "py": 0}, open(s + "/blockin/cut-transform.json", "w"))
json.dump({}, open(s + "/brief.json", "w"))
P
rc=0
run() { name=$1; shift; if out=$("$@" 2>&1); then echo "PASS $name"; else echo "FAIL $name"; echo "$out" | tail -5; rc=1; fi; }
run gen "$PY" -I "$S/gen.py" "$S"
run cut "$PY" -I "$HERE/cut.py" zephra "$S/painting.png" --out "$S/portrait-400.png"
run metrics "$PY" -I "$HERE/metrics.py" "$S/portrait-400.png"
run gaps "$PY" -I "$HERE/gaps.py" "$S/blockin" "$S/brief.json"
# blockin.py determinism: two runs of the real brazgor brief into the default (gitignored) out dir, hash every output file.
BO="$ROOT/imgWorkArea/hero-sd/brazgor/blockin"
blockin_hash() { "$PY" -I "$HERE/blockin.py" brazgor >/dev/null && (cd "$BO" && find . -type f ! -name preview.png | LC_ALL=C sort | xargs shasum -a 256 | shasum -a 256); }
blockin_count() { find "$BO" -type f ! -name preview.png 2>/dev/null | wc -l | tr -d ' '; }
if h1=$(blockin_hash) && n1=$(blockin_count) && h2=$(blockin_hash); then
  if [ "$n1" = "0" ]; then echo "FAIL blockin determinism (no output files)"; rc=1
  elif [ "$h1" = "$h2" ] && [ -n "$h1" ]; then echo "PASS blockin determinism"; else echo "FAIL blockin determinism (two runs differ)"; rc=1; fi
else
  echo "FAIL blockin (run failed)"; rc=1
fi
if git -C "$ROOT" check-ignore -q "imgWorkArea/hero-sd/brazgor/blockin/init.png"; then echo "PASS blockin output is gitignored"; else echo "FAIL blockin output is not gitignored"; rc=1; fi
run preview "$PY" -I "$HERE/preview.py" "$BO"
exit $rc
