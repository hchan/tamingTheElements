---
status: done
added: 2026-12-16
sim: no
size: S
priority: low
---

# Echo on the Fire floor, and showcase cut-out halo at 2560x1440
priority: medium
source: wispera-echo-sprite-matte-halo (Echo and showcase left open); qa-r48 #1

Two items left open after the Echo re-matte (b4a6fee7b).

## 1. Echo on the Fire floor
Headless shot `?manual=1&seed=7&hero=fiara&foe=echo` (Fire stage), 1280x720. Echo body (pale blue-white pixels) mean luma 191 against floor mean luma 46 (+12 offset ratio 3.49). Echo reads clearly on Fire (lighter than the floor, no blow-out, no vanish). Result: no render change needed; Echo is a PAINTED hero, so hero-grade does no rim light on it by design.
Crop: imgWorkArea/verdicts/echo-fire-contrast-and-showcase-halo/echo-air-vs-fire-2x.png (left Air floor, right Fire floor, 2x).

## 2. Showcase halo at 2560x1440
Reproduced (menu-qhd-2560x1440.png, crop showcase-rokcore-2560-crop.png). The showcase layer in a non-SD build loads `assets/img/map/<hero>Large.png`, a legacy 400x400 bitmap drawn about 900 px tall (2.3x upscale). The Rokcore Large art itself carries a pale grey dithered outline, a ragged matte and a hard vertical cut on its fog base; the CSS only adds a drop-shadow. This is matte/source art, not a render bug: a CSS mask or feather cannot recover the lost edge. Fix is art-side: re-matte rokcoreLarge.png (and check ourothLarge, wisperaLarge) with a soft feathered alpha and remove the light fringe, or ship the 1024 px showcase set (VITE_SD_ART=1, assets/img/showcase/, not present in the tree). No code change made.

## Progress
- 2026-12-16: item 2 done for rokcoreLarge.png only (tools/assets/matte-showcase-large.py, source kept as .rokcore.source.png): speckle/fog wisps removed, feathered, defringed; ourothLarge and wisperaLarge checked, clean, untouched. Crops in imgWorkArea/verdicts/echo-fire-contrast-and-showcase-halo/ (showcase-rokcore-before-after-side.png).

## Art director verdict (2026-12-17)

APPROVE rokcoreLarge re-matte (3e0601cd0). Side-by-side at 2560x1440: leg speckle and fog wisps gone, olive edge weaker, subject pixels untouched, no redesign, no regression. Gain is modest (ring luma flat 43.9 to 43.5); beats shipped. Ouroth and Wispera Large left as is (clean). Echo on Fire needs no change (luma 191 vs floor 46). Done.
