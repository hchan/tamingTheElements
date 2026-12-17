---
status: in-progress
added: 2026-12-17
priority: low
sim: no
size: S
---

# tour-arena unit test

Pin `launchArena` (src/game/app/tour-arena.ts): `record:false`, `replays.add` rejects with "The Tour does not record replays", `stageFade:true`, windup cue only when `rush` is set.

## Progress

- 2026-12-17: added src/game/app/tour-arena.test.ts (arcade launcher mocked; no source change).
