---
status: idea
added: 2026-11-27
source: qa-r49-findings.md (item 3); see also qa-r46 (b), qa-r48 #1
priority: medium
---

# Wispera and Echo sprite matte halo

Wispera (Fire and Water stages, `st-Fire-start.png`, `st-Water-super.png`) still has a hard, pixelated dither halo on its outer edge. Echo has the same rough edge. Fiara is now clean, so these two are the roughest sprites in the arena.

Also open: the hero showcase cut-out halo at 2560x1440 (qa-r48 #1).

Fix: re-matte Wispera and Echo with a soft feather (no hard dither ring), keep the rigged and baked look, check contrast on the Fire and Air floors, and get an art-director APPROVE before it enters `public/assets`. Visual change: confirm with real-game screenshots.
