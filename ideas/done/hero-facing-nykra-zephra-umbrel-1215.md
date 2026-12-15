---
status: done
priority: high
sim: no
added: 2026-12-15
---

# Nykra, Zephra, Umbrel face the wrong way in the picker (owner 2026-12-15)

Owner: the three look the wrong way in the World Tour picker (roster icons) and in play; all toons should face right.

## Findings (2026-12-15, by eye, scratch `.scratch/hero-facing/strips-f0.png`)

- NATIVE_FACING and the baked arena sheets were right (nykra, zephra west and drawn mirrored; umbrel east).
- Defect: the 80 px map strips `public/assets/img/map/{nykra,zephra}.png` (picker faces, HUD portraits, arena fallback before the sheet loads) were painted looking LEFT, mirror images of their `<hero>Large.png`; brazgor and pax strips look right. Nothing flips them.
- Umbrel strip matches its Large painting (tentacles trailing left, claws forward right); judged right-facing by eye, left unchanged. Its cut-in table entry was 0 (never flipped), so P2 Umbrel's cut-in looked away: now 1.

## Fix

`tools/assets/mirror-map-strips.ts` mirrors each 80 px frame in place (run on nykra, zephra). `src/game/assets/strip-facing.test.ts` pins every strip against its Large painting (fails for nykra and zephra before). `CUTIN_NATIVE_FACING.umbrel` 0 to 1 with a test.
