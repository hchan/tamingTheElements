---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# join-picker-pad-unplugged-1229

The "Pick your hero" box stayed over a running fight when the friend's gamepad was unplugged while picking. A second pad's
picker takes nothing from Player 1's pad, so a Player 1 on a gamepad could not close it.

## Outcome

The picker now closes when the pad that opened it goes, and the join prompt returns (after the pause screen, if one is up).
Test: `src/game/app/join-in-pad-unplug.dom.test.ts` ("the joining pad unplugged while the friend picks", both cases failed before the fix; also the pause-screen case).
Not checked: a real browser or real gamepad.
