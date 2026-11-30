---
status: done
added: 2026-11-29
---

# Long function splits: redo on main (sim: no | size: small per slice)

Stale `wt-long-*` branches split long functions, but their bases are old and the diffs conflict with current main, so they cannot be merged as they are. The split still applies; redo each on main as its own small slice (one function, one file group, no behaviour change). The branch only shows how the split was cut; do not cherry-pick. Related backlog (merge, not redo): [merge-fx-view-splits](merge-fx-view-splits.md), [merge-long-app-splits](merge-long-app-splits.md). No existing idea covers these redos (grepped ideas/ for the function names and `wt-long`).

Line counts are measurements on main 8fbb5b9f2 (opening `{` of the function line to its closing `}` at column 0, by awk). None touch src/core, goldens or shared files.

## Slices (function, file, lines now, old branch, slice)
- DONE slice: mountWeatherView, src/game/fx/weather-view.ts (file 464), 314 lines; wt-long-fx10 and wt-long-tools8; conflicts with the SKY badge change 1a69da69a. Slice: re-cut on top of the SKY badge, pulling sky, particle and badge painting into helpers beside weather-view.ts. Done 2026-11-29: now 119 lines, under 120.
- DONE slice: mountTerrainView, src/game/fx/terrain-view.ts (file 394), 338 lines; wt-long-views4. Slice: extract body tracker, near marking, chip layout and fade helpers. Done 2026-11-29: createBodyTracker, markNear, layoutChipLabels, fadeChips (338 to 223 lines; still over 120, stays grandfathered).
- OPEN slice (another builder is on it): mountCcView, src/game/fx/cc-view.ts (file 436), 356 lines; wt-long-fx4. Slice: extract per-status painters out of the mount closure.
- DONE slice: mountHazardView, src/game/fx/hazard-view.ts (file 371), 224 lines; wt-long-fx6. Slice: extract the per-hazard draw and update helpers. Done 2026-11-29: now 113 lines, under 120.
- DONE slice: echo-afterimage split, mountEchoAfterimage in src/game/fx/echo-afterimage.ts (file 159), 99 lines; wt-long-fx16. Slice: pull the ghost pool and placement into helpers. Done 2026-11-29: now 91 lines, under 120.
- DONE slice: spark pool split, src/game/fx/phaser-fx-sink.ts (file 225, SPARK_POOL 64); wt-long-fx8. Slice: move the pooled spark dots and their update listener into their own module. Done 2026-11-29: already on main as src/game/fx/spark-pool.ts (commit 9492a8a7b; phaser-fx-sink.ts is 154 lines and re-exports SPARK_POOL); no code change needed.
- OPEN slice: paintKfx extraction, wt-long-fx9. No `paintKfx` symbol exists on main (measured: `grep -rn paintKfx src tools` is empty), so first read the branch diff to find which main function it targets, then extract.
- DONE slice: idleLines, src/game/fx/idle-aura.ts (file 328), 75 lines; wt-long-fx15. Slice: split per-element line generation out of idleLines (idle-aura tests call it directly, keep its signature). Done 2026-11-29: now 29 lines, under 120.
- DONE slice: mountOnlineChat, src/game/app/online-chat.ts (file 234), 122 lines; wt-long-app17. Slice: extract view wiring and send/receive handlers. Done 2026-11-29: now 87 lines, under 120.
- DONE slice: firstRunHint, src/game/app/first-run-hint.ts (file 352), 112 lines; wt-long-app16. Slice: extract card build and dismiss logic (css test and dom tests pin the markup). Done 2026-11-29: buildCard, isNonMoveKey, removeAfterFade, watchBusy; touch copy stays removed.
- DONE 2026-11-29 slice: mountTutorial, src/game/app/tutorial.ts (file 185), 131 lines; wt-long-app5. Slice: extract step rendering and navigation. (now 109 lines: ringForTarget + newGameHost helpers; branch long-fn-mountTutorial)
- OPEN slice: renderSmooth, tools/assets/bake-rig-smooth.ts (file not counted), 133 lines; wt-long-misc12. Slice: split sampling, part placement and compositing; bake output must stay byte-identical.

Evidence 2026-11-29: the grandfather list in tools/ci/size-grandfather.json now has 21 longFunctionFiles (measured), so MAX_LONG_FUNCTION_FILES in tests/repo/file-size.test.ts is pinned at 21 (was 32).

## Acceptance per slice
Same behaviour: the function's existing tests pass unchanged, `pnpm gate:fast` green, no function over about 100 lines after the split where practical.

Closed 2026-11-30: obsolete, work already on main (tools/ci/size-grandfather.json longFunctionFiles is empty, MAX_LONG_FUNCTION_FILES = 0, eslint max-lines-per-function 120 enforced on src/game and src/ui; renderSmooth measured 90 lines; old wt-long-* branches thousands of commits behind main)
