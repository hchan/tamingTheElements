---
status: idea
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

## Outcome

Not done yet.
