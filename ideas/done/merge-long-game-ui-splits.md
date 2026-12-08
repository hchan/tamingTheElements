---
status: done
added: 2026-11-27
---

# Merge: long-function splits in src/game, src/ui, src/testing (6 branches)

Unmerged finished branches. None touch src/core, goldens or shared files. Next step: merge via merge:queue unless noted.

- wt-long-audio (2c57e2a8, queued): src/game/audio/arcade-audio.ts, split addArcadeLayer.
- wt-long-fn (c02eea7d, UNQUEUED): src/ui/screens/garrison.ts mount split, plus tools/ci/size-grandfather.json (drops garrison from longFunctionFiles; a shared-ish list, expect a conflict if other splits edit it).
- wt-long-game12 (c76d8fa6, queued): views/projectile-view.ts, split apply into loadArt/drawGlow.
- wt-long-game13 (9472c2d3, queued): testing/net/online-measure.ts, startMatch prelude.
- wt-long-game14 (43b126ba + 9472c2d3, queued): same file, contains game13's commit plus drain/settle/step/report split.
- wt-long-game15 (7856bf17, queued): a11y/pause-dialog.ts, createPauseDialog helpers.

Duplicate: game13 is fully contained in game14 (shared commit 9472c2d3). Drop game13 as redundant once game14 lands (or merge game13 first, then game14 is 1 commit).
Unqueued: wt-long-fn needs queuing.

Progress (2026-11-28): not yet merged, still ahead of main: wt-long-fn(1) wt-long-game12(1) wt-long-game13(1) wt-long-game14(2) wt-long-game15(1).

Progress (2026-11-29): merged wt-long-game14 (includes game13, so game13 is now redundant and can be dropped) and wt-long-game15. Still open: wt-long-audio, wt-long-fn, wt-long-game12.

Closed 2026-11-30: obsolete, work already on main (tools/ci/size-grandfather.json longFunctionFiles is empty, MAX_LONG_FUNCTION_FILES = 0, eslint max-lines-per-function 120 enforced on src/game and src/ui; renderSmooth measured 90 lines; old wt-long-* branches thousands of commits behind main)
