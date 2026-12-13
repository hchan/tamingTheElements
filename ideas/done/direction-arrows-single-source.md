---
status: done
priority: low
sim: no
size: S
added: 2026-12-08
---

# Direction arrows single source

The nine direction glyphs are duplicated in `src/game/app/training-input-model.ts` and `src/game/app/input-display.ts`. Export the glyph
table from the pure model as `DIR_ARROWS`; input-display keeps only its name map. Test: input-display glyphs equal `DIR_ARROWS[key]`.
