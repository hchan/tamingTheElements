---
status: done
added: 2026-12-02
sim: no
size: S
---

# always5 metrics: corrupt gate-summary.json counted as green

## Problem

`readMainRed` in `tools/ci/always5-metrics.ts:107` returns `false` in its `catch` (line 111-112) when `gate-summary.json` is truncated or not valid JSON. `main` (line 128) stores that as `mainRed: false`, and `buildReport` (line 60) counts only `mainRed === true` as red time. A corrupt summary therefore records main as green when its state is unknown, and the red-minutes metric silently under-counts.

## Proposed fix

Make the result tri-state (`red`, `green`, `unknown`). A missing file stays green (no gate has run yet, nothing known red). A corrupt file or a summary without a boolean `pass` becomes `unknown` and prints a stderr line naming the path. `Sample.mainRed` becomes `boolean | 'unknown'`, `parseSamples` keeps it, and `buildReport` reports `unknownMinutes` separately and never counts unknown as green or red; `formatReport` prints it when non-zero.

## Test

In `tests/repo/always5-metrics.test.ts`: a truncated `gate-summary.json` (fixture under the worktree `.scratch/`) gives `unknown`, not green; valid red and green summaries and a missing file are unchanged; `buildReport` counts unknown samples in `unknownMinutes` only.
