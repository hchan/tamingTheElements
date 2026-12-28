---
status: idea
added: 2026-12-28
priority: medium
size: small
sim: no
---

# This morning's fixes have not been seen in a real browser

## Goal

Several fixes merged this morning were proven only in fake-DOM unit tests. Drive them in the real game with real keys and mouse and fix what turns out wrong: the two-player pause menu, the World Tour Bonus Stage pause, held keys and fast double presses on result screens and menus, the damage numbers on the result card, a clean round 2, and one "Learn this hero" drill.

## Files

- `src/game/a11y/pause-dialog.ts`
- `src/game/app/bonus-stage-pause.ts`
- `src/game/app/arcade-versus.ts`
- `src/game/hud/round-result.ts`
- `src/game/app/hero-drill-steps.ts`

## Outcome
