---
status: done
added: 2026-11-28
---

# Keep a lifted damage number inside the HUD frame

`clearOfPops` (src/game/hud/arcade-hud.ts, shared file: one agent at a time) lifts a number above any overlapping pop when neither side fits (commit "clear-of-pops-pingpong"). If obstacles stack high, the lifted number can end above the HUD frame top. `HudNumbers.draw` then runs `clampNumber`, which floors y at `NUMBER_TOP + h`, so the final position is clamped today but may sit on top of a pop other than the oldest, and the stored per-number `shift` keeps the unclamped lift.

## Goal

Clamp the number inside the HUD frame inside `clearOfPops` (use `HudRect` frame and `hudFrame`/`viewOfCamera`; no new helper). When the clamp forces overlap, prefer in-frame overlap with the oldest pop (lowest obstacle index) over leaving the frame. Store the clamped shift so it does not grow each frame.

## Files

- src/game/hud/arcade-hud.ts (clearOfPops; shared file)
- src/game/hud/hud-numbers.ts (shift memory, if needed)
- src/game/hud/hud-numbers.test.ts, src/game/hud/arcade-hud.test.ts (unit tests)

View only, no src/core.

## Acceptance

`vitest run src/game/hud` green, eslint, typecheck. Tests: a full-height wall of pops leaves the number inside the frame (added in hud-numbers.test.ts); a `clearOfPops` unit case where the lift would exit the frame.

## Progress

Done: `clearOfPops` and `HudNumbers` clamp the lifted number inside the frame (merged earlier); status corrected so tests/repo/ideas-queue.test.ts passes.
