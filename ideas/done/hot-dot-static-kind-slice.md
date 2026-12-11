---
status: done
priority: low
added: 2026-12-08
---

# Static over-time kind slice (hot-dot-static-kind-slice)

Added OtKind.static (status 22, 2 damage every 20 ticks for 80 ticks, refresh extends and never stacks, cleansable, 1 HP floor, HUD word SHOCK, hostile chip) to the withOverTime system. Zephra's static-mote rider is data-flagged off (STATIC_ENABLED false), so goldens and balance stay +0.0pp; no SIM_VERSION bump. The flag-on end-to-end test injects `riderTable(false, true)` into `otRiders` (new optional table parameter), since mocking a src/core const is banned. Bleed and static are built dark; HoT abilities remain in hot-dot-abilities.
