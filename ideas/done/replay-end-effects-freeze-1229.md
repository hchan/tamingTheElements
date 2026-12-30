---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---
# A finished replay leaves the last hit's effects stuck on screen

## Goal

When a replay ends, its last effects fade as they do at the end of a live fight.

## Files

- `src/game/scenes/Arena.ts`
- `src/game/scenes/replay-end-effects.dom.test.ts`

## Outcome

The end of a replay paused the loop without marking the fight as over, so the effects held their frame for good, as
they do under Pause. It now counts as over. Pause and Step before the end still hold them.

Test: `src/game/scenes/replay-end-effects.dom.test.ts`.

Not checked: no browser run or screenshot.
