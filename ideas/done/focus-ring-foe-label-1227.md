---
status: done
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
- `src/game/hud/foe-tray.colours.test.ts`
- `tests/e2e/versus-desktop-grid.spec.ts`
- `docs/qa/focus-ring-foe-label-1227.png`
- `tools/ci/e2e-durations.json`

## Progress

- [x] Confirm both faults with a browser probe.
- [x] Fix, with a test that fails without each fix.

## Outcome

Both faults were real.

Ring: the 5 px picker focus ring runs into the 3 px gap between tiles, and the next tile painted over it (20 of 24 tiles, Versus and World
Tour, normal and high contrast). No scroll box cut it. The focused tile now has `z-index: 2`. The test in
`tests/e2e/versus-desktop-grid.spec.ts` (long gate) walks every tile with Tab; with the fix removed in the page it reported 20 of 24 hidden.

FOE label: it computed 1.56:1 over a white sky and 1.78:1 over a black one, on the top scrim. It is now `#e8e0f8` at the tray's own opacity,
and `src/game/hud/foe-tray.test.ts` asks for 4.5:1 on either sky.

Picture (FOE header above, focused first tile below): `docs/qa/focus-ring-foe-label-1227.png`.

Not proven: only 1280x720 in SwiftShader Chromium was measured; Shift+Tab walks, other window sizes, team modes and touch were not. The ability
chips beside the label were not changed; over a white sky they are about 3:1 (estimate). In high contrast the picker ring is white among
white tile borders, not the amber of the older rule; it is complete but not very distinct.
