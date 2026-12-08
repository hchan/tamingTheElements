---
status: done
added: 2026-11-27
---

# Merge backlog: fx view splits (long-tools8, long-views4)

Finished, unmerged splits of Phaser fx views under src/game/fx.

None touch src/core, goldens or shared files (main.css, Hud.ts, action-bar.ts, arcade-hud.ts, pose-layer.ts, REPO-MAP.md) unless noted. None are duplicates unless noted.

## Branches (branch, sha, chain, what)
- wt-long-tools8 edfe3a91, queued: split mountWeatherView helpers (weather-view.ts).
- wt-long-views4 868a3f8a, queued: split mountTerrainView (terrain-view.ts): body tracker, near marking, chip layout and fade helpers.

## Flags
- src/core/goldens/shared files: no. Duplicate: no. Visual code: a real-game screenshot check is worthwhile.

## Next step
- Both queued: merge via merge:queue.

Progress (2026-11-28): not yet merged, still ahead of main: wt-long-tools8(1) wt-long-views4(1).

Closed 2026-11-30: obsolete, work already on main (tools/ci/size-grandfather.json longFunctionFiles is empty, MAX_LONG_FUNCTION_FILES = 0, eslint max-lines-per-function 120 enforced on src/game and src/ui; renderSmooth measured 90 lines; old wt-long-* branches thousands of commits behind main)
