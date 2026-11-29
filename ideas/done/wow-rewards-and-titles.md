---
status: done
added: 2026-11-12
---

# Seasonal rewards and titles

Source of the idea: World of Warcraft arena PvP. Cosmetic rewards for ladder rank: a hero skin recolour, an avatar frame, a title shown on the name plate. Cosmetics only, never power.

## Progress (2026-11-29)

Built, not yet on main: branch `worktree-agent-a24316d798b05c817`, commit 4ce5b687b (`src/ui/screens/titles.ts`, `objectives.ts`, `objectives.dom.test.ts`). It adds chapter titles (`titleForChapter`) shown on the objectives screen. Its gate:fast was red only from 3 training dom tests, which another builder is fixing; merge once those land.

Left:
- Unit test table for `titleForChapter` (after the branch lands).
- Show the earned title in Settings and on the results screen / name plate.
- Ladder-rank titles (the seasonal part of this idea), plus the skin recolour and avatar frame.
