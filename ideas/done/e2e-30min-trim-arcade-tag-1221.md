---
status: done
added: 2026-12-21
size: S
priority: high
sim: no
class: chore
---

# Trim tests/e2e/arcade-tag.spec.ts wall time

Goal: cut the solo wall time of `tests/e2e/arcade-tag.spec.ts` (about 57 s of wall share nightly) by at least 15% without losing coverage. Replace wall-clock waits with stepped ticks or condition polls, shorten cooldown waits to the exact constant. Drop a test only when another e2e spec and a unit test both cover it.

## Trial result (2026-12-21): under 15%, spec reverted

All runs PC short lane, 1 worker, router only.

| run | sha | total | t1 picker | t2 HUD/tag | t3 two rounds | t4 KO call |
| --- | --- | --- | --- | --- | --- | --- |
| before | d46819c (job raw-20261221-170124-short-eeef58) | 57.9 s | 4.9 | 17.9 | 18.8 | 5.9 |
| after (first run, PC busy) | 22232dc (raw-20261221-171923-short-2b86f6) | 71 s | 4.6 | 14.0 | 30.9 | 11.7 |
| after (clean) | f480e4a (raw-20261221-172232-short-5b1a6b) | 57.3 s | 4.7 | 13.8 | 15.6 | 12.6 |

Trial change: a local `tagNow` (the `arena.tag()` probe without `tag()`'s two-frame wait) for six reads that follow synchronous steps, and the final `page.goto(START)` (about 8.3 s, to re-check the menu list) replaced by asserting the menu already shown at `#main`.

Findings from a lap-instrumented run (job raw-20261221-171206-short-e4f742):
- Sim ticks are nearly free: step(160) took 37 ms, the whole 2-round loop 2.9 s. Wall time is boot (about 2.4 s per fight2v2), `rAF` waits (each `tag()` frame wait 0.7-1.7 s under SwiftShader), `keyboard.up` (3.0 s), the live-region polls (1.7-1.9 s) and the final `page.goto` (8.3 s).
- Tests 1-3 fell from 41.6 s to 34.1 s (-18%), but untouched test 4 rose 5.9 s to 12.6 s: the removed `goto` had been warming something (probably lazy chunks and assets) that test 4 now pays for. Net wall change is -1%, so the cut is below the 15% bar and the spec was reverted.
- Next: the cold cost moves, it does not vanish, so the lever is page boot and asset preload (other builder), plus the unexplained 3.0 s `keyboard.up(Digit9)` and 1.5 s `hover()` on `#arcadeTag` (probably rAF-bound actionability waits).

## Trial 2 (2026-12-21): key and hover shortcuts, no gain, spec reverted

Change: Digit9 down/tick/up as one in-page `KeyboardEvent` dispatch; `hover()` on `#arcadeTag` replaced by `boundingBox()` + `mouse.move`. PC short lane, 1 worker.

| run | sha | total | t1 | t2 | t3 | t4 |
| --- | --- | --- | --- | --- | --- | --- |
| before | 9ed5474 (raw-20261222-060614-short-e508e1) | 75 s wall (54.5 s of tests) | 8.7 | 15.8 | 24.4 | 5.6 |
| after | fc5b75c (raw-20261222-062249-short-1a2f49) | 93 s wall (74.2 s of tests) | 7.9 | 24.2 | 34.2 | 7.9 |

The after run was slower in every test including untouched t3 and t4, so the PC load (not the change) dominates; run-to-run noise (about 30%) is larger than the 15% bar. A single run per side cannot resolve it; a quiet-PC pair of runs or in-page lap timing is needed before judging these shortcuts.

## Outcome (2026-12-23): stopped, spec already under 60 s

Baseline only, no spec change. PC short lane, 1 worker, router (job raw-20261223-015318-short-fb460b, sha 77f86ea, load1 avg 8.3, max 8.26, 22 GB free): 4 passed, 57 s wall, tests 5.0 + 17.4 + 17.6 + 5.2 = 45.2 s. Line 108 (two rounds) passed in 17.6 s at this load; its earlier 60 s timeout looks load-driven (PC load1 above 40), as the comment at the test already says. Trials 1 and 2 above showed the remaining cost is boot, rAF waits and cold-cache moves, with run noise (about 30%) above the 15% bar, so no safe cut was made. Coverage unchanged; nothing dropped.
