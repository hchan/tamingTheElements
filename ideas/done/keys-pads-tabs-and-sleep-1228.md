---
status: done
added: 2026-12-28
priority: low
class: bug
---

# Key names, pads, second tabs and sleep

Sweep the small files that decide what a player feels with no direct test (key-layout, pad-hand, watch-stored-key, wake-watch) and their callers, and fix what can be proven.

## Outcome

Five faults fixed, each with a test that fails on the old code. No browser, two-tab or real-pad run was made.

- Keys rebound in a second tab did not apply here, and the next rebind here wiped them: `src/ui/screens/bindings-two-tabs.dom.test.ts`.
- Pad buttons and stick deadzone changed in a second tab, the same: `src/ui/screens/bindings-two-tabs.dom.test.ts`.
- After a keyboard layout change (no layout map), two keys could be named with one letter: `src/game/platform/input/key-layout.dom.test.ts`.
- The pause dialog and the match-start line said Shift P on layouts where that key prints another letter: `src/game/a11y/pause-key-name.dom.test.ts`.
- A Bonus Stage did not pause when the player's pad was unplugged: `src/game/app/bonus-stage-pad-loss.dom.test.ts`.

Also covered, no fault found: which pad is the player's (`src/game/platform/input/pad-hand.test.ts`). Sleep and wake is covered through the screens by `src/game/app/sleep-and-wake-1228.dom.test.ts`.

A screen already open does not redraw its button names when another tab changes them; it does on the next press there.
