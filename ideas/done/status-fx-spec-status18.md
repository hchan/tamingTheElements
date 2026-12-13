---
status: done
added: 2026-12-13
priority: medium
---

# status-fx spec: extra status 18 (Burning) in bursts

`tests/e2e/status-fx.spec.ts` failed (1280x720, 800x450, reduced motion) because `statusFx().bursts` held an extra status 18.
Status 18 is `StatusId.burning` (over-time DoT). `terrain-layout.ts` applies it to a hero standing on a fire-terrain patch during the fight
(`fireBurns(...)` then `applyOt(... OtKind.burning)`), and the spec parks the hero at (600, 360). So the game is right (an environmental status, with
its own burst and loop) and the spec was stale. No src/core edit.

Fix: the spec narrows every probed burst, loop and fade list to the ids it grants (`GRANTED`), so terrain statuses cannot fail it.
Before (PC, sha e214a8a): 1 passed, 3 failed.
