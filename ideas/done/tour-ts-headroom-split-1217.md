---
status: done
priority: medium
added: 2026-12-17
---

# tour.ts headroom split

`src/game/app/tour.ts` was near the file-size limit. `SPLASH_MS` and `listenEscape` moved to `src/game/app/tour-keys.ts` (imported by `tour.ts`, behaviour unchanged), pinned by `tour-keys.test.ts`.
