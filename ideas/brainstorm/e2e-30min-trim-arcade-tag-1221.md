---
status: idea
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
