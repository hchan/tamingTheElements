---
status: done
sim: no
size: S
added: 2026-12-08
---

# input-display live RLE pure helpers

`createInputDisplay` in src/game/app/input-display.ts is about 71 lines (eslint limit 70). Move the run-length logic out of the `sample` closure into exported DOM-free helpers `pushLiveCmd(rle, cmd, maxRuns = LIVE_RUNS)` (extend the last run or push `(cmd, 1)`, drop the oldest pair when over `maxRuns * 2`) and `rleTicks(rle)` (sum of the counts), with unit tests. No behaviour change.
