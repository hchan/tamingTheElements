---
status: done
added: 2026-12-29
priority: low
class: bug
---
# Swap press after the round is over shows a wrong line

## Problem
Pressing Swap during the K.O. or the round result said "Can't swap: round not started", and a swap pressed just before the K.O. said "Can't tag right now" over the K.O. banner.

## Outcome
Once the round is over a swap press gets no line or refusal sound, and a press still waiting is dropped. The intro still says the round has not started. Test (failed before the fix, passes after): `src/game/scenes/swap-after-ko.dom.test.ts`. No screenshot and no browser run.
