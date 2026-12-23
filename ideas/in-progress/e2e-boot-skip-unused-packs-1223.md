---
status: in-progress
added: 2026-12-23
size: M
priority: high
sim: no
class: chore
---

# E2E boot: skip packs the arena never uses in test builds (slice S2 of e2e-30min-cheaper-boot-1221)

Goal: in dev/test builds that boot straight into a match (?ff=arenaDemo, ?ff=play, ?hero=) Preload skips the map pack and any menu-only art; later scenes load them on demand. Production unchanged.
Files: src/game/assets/load-list.ts, src/game/scenes/Preload.ts, a unit test next to load-list-audio-defer.test.ts.
