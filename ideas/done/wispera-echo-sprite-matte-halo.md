---
status: done
added: 2026-11-27
source: qa-r49-findings.md (item 3); see also qa-r46 (b), qa-r48 #1
priority: medium
---

# Wispera and Echo sprite matte halo

Wispera (Fire and Water stages, `st-Fire-start.png`, `st-Water-super.png`) still has a hard, pixelated dither halo on its outer edge. Echo has the same rough edge. Fiara is now clean, so these two are the roughest sprites in the arena.

Also open: the hero showcase cut-out halo at 2560x1440 (qa-r48 #1).

Fix: re-matte Wispera and Echo with a soft feather (no hard dither ring), keep the rigged and baked look, check contrast on the Fire and Air floors, and get an art-director APPROVE before it enters `public/assets`. Visual change: confirm with real-game screenshots.

## Progress 2026-12-16

Wispera: no change. Real-game screenshots on the air stage show a soft edge already (source part has gradient alpha). Echo: the rig body part had a hard 1-px alpha stair edge and a translucent notch at the top rim. Fixed with `tools/assets/matte-echo-body.py` (feather plus edge-colour extension, interior RGB untouched), then `assets:bake` and `assets:sheets`. Before/after sheet: `.scratch/echo_before_after_sheet.png`. Awaiting coordinator (art director) approval. Hero showcase 2560x1440 halo not touched.

## Art director verdict (2026-12-17)

APPROVED for Echo (b4a6fee7b): feathered alpha and filled top-rim notch, design unchanged, visibly cleaner on the before/after sheet. Wispera halo not reproducible in real-game shots (soft edge already), so no Wispera change. Hero showcase cut-out halo (qa-r48 #1) and Echo on the Fire floor remain unchecked.
