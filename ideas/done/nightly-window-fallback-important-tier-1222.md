---
status: done
added: 2026-12-22
size: S
priority: high
sim: no
class: bug
---

# Nightly window fallback ignored the important tier

Cause (2026-12-22 23:00 slot): main was red on the PC gate (b01bdb6) and the newest green 81dfd54 was 81 commits behind main. Inside the 22:30-07:00 window a stale green should fall back to the tip of main (the PC gate is frozen, no fresher green can appear), but `submit` in tools/ci/nightly-e2e.ts set `inWindow` only for `tier === 'full'`. The 23:00 nightly runs the `important` tier, so it took the out-of-window branch and skipped ("target 81dfd54 is 81 behind main; wait for the PC gate on main"); the night ran no full e2e.

Fix: `inWindow` now holds for every tier except `rest` (the weekly rest run is a daytime job with its own status).

## Outcome

Fixed in tools/ci/nightly-e2e.ts; test `tests/repo/nightly-submit-stale-target-guard.test.ts` ("the important tier ... also falls back to the tip in the window") fails on the old main. Process guard: the test pins the tier the 23:00 slot actually runs, so a tier rename or new tier cannot silently drop the fallback again.
