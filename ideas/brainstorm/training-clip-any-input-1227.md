---
status: idea
added: 2026-12-27
priority: medium
size: small
sim: no
class: bug
---
# A practice clip in Training records every way of playing and lasts as long as it was played

## Goal

A recorded dummy clip misses moves made with a gamepad or by clicking the action bar, and it is timed by the clock, so it comes
out too long when the fight runs slower than full speed. Record the player's real command for each fight tick instead.

## Files

- `src/game/app/training.ts`

## Progress

- OPEN slice: record the player's per-tick command from the running fight.
