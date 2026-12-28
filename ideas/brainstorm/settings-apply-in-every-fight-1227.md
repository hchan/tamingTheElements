---
status: idea
added: 2026-12-27
priority: medium
size: small
sim: no
class: bug
---

# Every fight choice in Settings applies in replays, Training and Online too

## Goal

A fight-related choice made in Settings (size, game speed, damage numbers, reduce motion, high contrast, volumes, keys) behaves
the same in the replay viewer, Training and Online fights as in Versus and World Tour, except where a difference is intended.
Trace each one, and fix any that is ignored with a test that failed before the fix.

## Files

`src/game/app/training.ts`

## Progress

- 2026-12-27: traced. Found one fault: Training counts clip and history ticks on the wall clock, so it ignores Game speed.
