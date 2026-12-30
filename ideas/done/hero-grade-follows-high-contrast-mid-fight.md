---
status: done
class: visual
added: 2026-12-29
priority: low
size: small
sim: no
---
# Hero bodies follow high contrast changed during a fight

High contrast turned on or off mid-fight changed the HUD portraits at once but not the hero bodies, which kept the old grade until the next fight.

## Files

- `src/game/views/pose-frames.ts`
- `src/game/views/pose-sheets.ts`
- `src/game/views/hero-grade-live.test.ts`

## Outcome

Sheet and walk-cycle bodies ask for the grade on every frame drawn. Test: `src/game/views/hero-grade-live.test.ts` (failed before the fix).

Real-game shots (seed 7 demo with `?p1=fiara`, high contrast toggled mid-fight): `docs/qa/hero-grade-contrast-on-1229.png` (ungraded) and `docs/qa/hero-grade-contrast-off-again-1229.png` (graded again).
