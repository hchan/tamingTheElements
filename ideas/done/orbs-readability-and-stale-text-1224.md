---
status: done
added: 2026-12-24
priority: medium
class: visual
sim: no
size: S
---

# orbs-readability-and-stale-text-1224

Goal: keep the magic orbs and the floating damage numbers readable together (dark `withMagic`), fix "a earth patch" / "a air patch"
in the spoken line, and correct out-of-date text in a few documents.

Files: src/game/hud/orb-clear.ts, src/game/hud/hud-numbers.ts, src/game/hud/magic-orbs-view.ts, src/game/fx/shock-numbers.ts,
src/game/hud/hud-combo.ts,
src/game/fx/shock-parts.ts, src/game/fx/terrain-fx.ts, their tests, and the named documents

Test: each display fix has a test that fails without it; with the flag off numbers land where they did

Acceptance: real-game 1280x720 shots with the switch on looked at; no change for players with the switch off

## Outcome

With the orbs drawn, damage numbers (HUD and arena) and the combo readout go under the orb rows; with the switch off nothing
moves. A number sent under the orbs stays there while it rises and shrinks. The terrain line says "an earth patch" and "an air
patch". Four stale documents are corrected.

Tests: src/game/hud/orb-clear.test.ts, src/game/hud/hud-numbers.test.ts, src/game/hud/magic-orbs-view.test.ts,
src/game/hud/hud-combo-place.test.ts, src/game/fx/shock-numbers.test.ts, src/game/fx/terrain-fx.test.ts.

Real-game 1280x720 shots with the switch on (PC): docs/qa/orbs-numbers-light-1224.png, docs/qa/orbs-numbers-large-1224.png.

Not covered: a combo readout that fits nowhere is still drawn faint over whatever art is behind it, as before.
