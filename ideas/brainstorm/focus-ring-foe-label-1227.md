---
status: idea
added: 2026-12-27
priority: medium
size: small
sim: no
class: visual
---

# The keyboard ring on a hero tile is fully visible and the FOE label can be read

## Goal

Two small faults seen in real-game pictures. In the "Pick your hero" grid the keyboard focus ring on a hero tile is partly hidden. In a
fight the small FOE label above the opponent's ability tray is very faint in normal contrast. Both are confirmed in the game before any change.

## Files

- `src/ui/styles/main/07-hero-grid.css`
- `src/game/hud/foe-tray.ts`
- `src/game/hud/foe-tray.test.ts`
- `tests/e2e/versus-desktop-grid.spec.ts`

## Progress

- [ ] Confirm both faults with a browser probe.
- [ ] Fix, with a test that fails without each fix.

## Outcome

Not done yet.
