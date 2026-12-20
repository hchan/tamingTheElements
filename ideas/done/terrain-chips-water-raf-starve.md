---
status: done
priority: medium
size: S
added: 2026-11-30
sim: no
---

# terrain-chips-water: rAF stalls under PC load (frames() times out)

Follow-up to `terrain-chips-water-screenshot-cost.md`. Skipping artifact screenshots (branch `terrain-chips-water-screenshot-cost`, 4a0affe88) did NOT fix the spec: on the PC at load1 20-35, job 20261130-065922-short-e24b62 (exit 1) timed out at 60 s in `frames()` (spec line 14, the double requestAnimationFrame evaluate) called from `terrain()` in `wall()` (test 1, all 3 repeats) and in `chunk()` (test 2, 2 attempts). Baseline on main, job 20261130-064304-short-7f3c8a (exit 1): test 1 red 3/3. So the stall is rAF starvation in the page, not screenshot cost. Try: poll sim state with a bounded `a.step`/`stepLive` and read terrain from `__TTE__` without waiting on rAF, or call `a.settled()`, and loop fewer terrain() reads (wall() does 10 per call).

## Pool-check note (2026-11-30, ideas-hygiene-1130b)

Merge 3bb2cf0b1 capped the rAF waits but no PC run verified it; the idea stays until `e2e -- tests/e2e/terrain-chips-water.spec.ts` is green on the PC. pool:check "merged but not moved" is a false positive.

## Progress (2026-11-30, pool-next-merged-unmoved-sweep)

Not every slice is shipped; the "merged but idea not moved" note is a false positive.

- DONE: PC verification of the rAF-wait cap, `e2e -- tests/e2e/terrain-chips-water.spec.ts` green 3/3 on the PC (commit 3dd54c7a6).

## Outcome

Done. The rAF-wait cap (3bb2cf0b1) was verified: `tests/e2e/terrain-chips-water.spec.ts` green 3/3 on the PC, recorded in commit 3dd54c7a6. The earlier "OPEN slice" bullet was stale and caused the 2026-12-17 triage to reopen it.
