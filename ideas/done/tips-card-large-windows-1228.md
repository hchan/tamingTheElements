---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: visual
---
# The first-fight tips card leaves both heroes visible in common desktop windows

## Goal

Every new player sees the tips card in their first fight. At 1280x720, 1366x768, 1440x900, 1600x900, 1920x1080 and
2560x1440, at Largest and Smallest Display Size, it covers neither hero at their start spot, nor either action bar, the top
HUD, the day-phase line or the two-player key list. Text stays at least 14px and Got it stays reachable.

## Files

- `src/game/app/first-run-hint.ts`
- `src/game/app/arcade-versus.ts`
- `src/ui/styles/main/10-help-first-run.css`
- `src/game/app/arcade-keys-hint-layout.dom.test.ts`
- `src/game/app/arcade-versus-hint-mount.dom.test.ts`
- `src/game/app/first-run-hint-card.dom.test.ts`
- `tests/repo/first-run-hint-css.test.ts`
- `tests/repo/touch-css.test.ts`
- `docs/qa/tips-card-large-windows-1228-before-1600x900.png`
- `docs/qa/tips-card-large-windows-1228-after-1600x900.png`
- `docs/qa/tips-card-large-windows-1228-after-one-player-1600x900.png`
- `docs/qa/tips-card-large-windows-1228-after-one-player-1440x900-smallest.png`
- `ideas/brainstorm/tips-card-tall-windows-small-size-1228.md`
- `src/game/app/arcade-keys-hint.ts`
- `docs/qa/versus-keys-list-1228-before-1280x720.png`
- `docs/qa/versus-keys-list-1228-after-1280x720.png`
- `ideas/done/versus-keys-list-1228.md`

## Outcome

Measured on the PC at the six sizes, Largest and Smallest, one and two players: the card covers 0px of either hero and
touches no action bar, top HUD, day-phase line or key list. Before, it covered up to 77px (one player) and 97px (two).

- From 501px tall, Got it sits beside the lines. Two players get the one-line card on one row from a 701px picture up.
- From an 861px picture up, the one-player card stacks the heading and Got it at the right; 14px up to 1100px.
- Got it now takes the card's text size (it was the browser's 13.33px).

Pictures: `docs/qa/tips-card-large-windows-1228-before-1600x900.png` and `-after-1600x900.png` (two players),
`-after-one-player-1600x900.png` and `-after-one-player-1440x900-smallest.png`. Test:
`src/game/app/arcade-keys-hint-layout.dom.test.ts`. The measuring spec was temporary and is removed.

Not measured: the gamepad wording, and 4:3 windows at a small Display Size (follow-up idea).
