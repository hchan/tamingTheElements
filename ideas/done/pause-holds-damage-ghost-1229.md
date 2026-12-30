---
status: done
added: 2026-12-29
priority: low
class: bug
---
# Pause holds the lost-life ghost

## Problem
Pausing just after a hit drained the bright "life just lost" part of the life bar behind the pause screen, so it was gone after Resume.

## Outcome
The ghost stays as it was while the pause dialog is up and drains after Resume. Test (failed before the fix, passes after): `src/game/hud/hud-bar-painter.trail.test.ts`. No screenshot and no browser run.
