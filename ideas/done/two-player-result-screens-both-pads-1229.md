---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---
# Player 2's gamepad works the two-player result screen

## Goal

After a two-player Versus fight only Player 1's gamepad moved the focus, pressed or went back on the result card, and on the
loading screen of the Rematch after it. Both players' pads should.

## Files

- `src/ui/pad-nav.ts`
- `src/game/app/arcade-versus.ts`
- `src/game/app/pad-nav-two-player-results.dom.test.ts`

## Outcome

Both players' pads, as the fight seated them, now work the result card and the two-player loading screen's Back:
`src/game/app/pad-nav-two-player-results.dom.test.ts` (all three cases failed before the fix).

Kept on purpose: on the two-player hero picker the menu controls outside the hero grid (options, Back) stay Player 1's;
Player 2's pad moves, picks, cancels, takes a random hero and fights with its own cursor (documented in `pad-nav.ts` and
`pick-input.ts`, pinned by `pad-nav-pads.dom.test.ts`). The round cards and the versus splash art take no input.

Not checked: a real browser or real gamepads.
