---
status: idea
added: 2026-12-28
priority: medium
sim: no
class: bug
---

# Leaving a fight closes all of it, and an Online fight that cannot start tells both players

Stability hunt. `destroyArenaParts` stops at its first throw, so later views keep their listeners and sounds into the next
fight. When Phaser refuses to start an Online fight an empty `#game` box stays on the page and the opponent is told nothing.
The other teardown paths (HUD, board, replay viewer, results) get the same check.

## Files

To be listed when the work is done.

## Outcome

Open.
