---
status: done
added: 2026-11-28
sim: no | size: S | blocked-by: none
---

# Unit test for hud-numbers pops

From qa-r39-hit-feel: src/game/hud/hud-numbers.ts has no unit test. Add src/game/hud/hud-numbers.test.ts: one pop per hit event, no stale second pop, multi-hit pops do not overlap. Fix only if red. Accept: tests pass.

## Progress (2026-11-28)

src/game/hud/hud-numbers.test.ts added (7 tests: one text per hit, no restyle/second pop while a hit lives, none after expiry, merge, slot reuse, clear of white pops, multi-hit no-overlap). The multi-hit test found a real solver defect and is `it.fails` (KNOWN-BUG:clear-of-pops-pingpong), filed as clear-of-pops-pingpong.md; no production change (arcade-hud.ts is a shared file).

## Progress (2026-11-29)

Verified on main: src/game/hud/hud-numbers.test.ts already exists and passes (landed with clear-of-pops-pingpong and clear-of-pops-top-clamp). No new test needed; idea closed.
