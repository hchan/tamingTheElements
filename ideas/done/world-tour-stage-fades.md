---
status: done
added: 2026-12-01
---

# World Tour stage fades

Between World Tour stages the arena cut hard to the next card. Before this change only a 200 ms fade-in existed for every Arena start (`src/game/scenes/scene-wipe.ts`, used at `Arena.ts` create); no fade-out and no Tour-specific fade.

Done: `ArenaLaunch.stageFade` (set by `tourLaunch` in `src/game/app/tour.ts`) makes the Arena fade in over `STAGE_FADE_MS` (350 ms) and fade out to black during the last 350 ms of the 1200 ms end delay, before `onEnd`. Reduced motion (Settings toggle or OS) skips both (`stageFadeDuration` returns 0). Pinned by `src/game/scenes/scene-wipe.test.ts`. No mid-transition screenshot taken (camera fades run on the render loop; not cheap to catch).
