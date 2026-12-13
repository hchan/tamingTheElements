---
status: done
added: 2026-12-13
priority: medium
---

# gem-powerups-consts depcruise error

`src/game/app/gem-powerups-consts.test.ts` imported `src/core/data/gems.ts` directly, breaking `core-only-via-index` in depcruise. The gems constants are not
exported from `src/core/index.ts`, so the sim cross-check moved to `tests/repo/gem-powerups-consts.test.ts` (tests/repo may import core internals); the
remaining game-side checks stay in place. Note: player-facing gem blurbs say "twice the size and strength" while the sim uses 1.7x (reported, not changed).
