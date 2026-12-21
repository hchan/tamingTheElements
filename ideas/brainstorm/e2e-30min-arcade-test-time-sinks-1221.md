---
status: idea
added: 2026-12-21
size: S
priority: high
sim: no
class: chore
---

# Find where arcade-defence e2e tests spend their 4-8 s each

A profile showed a warm arena-demo boot takes about 1.5 s (asset preload about 0.65 s), yet each test in `tests/e2e/arcade-defence.spec.ts` takes about 4-8 s. Candidates: the lazy arcade chunk, menu-to-match navigation, round-1 intro stepping, fixed waits, frame cost under load. Instrument one test and the helpers it uses, write a per-phase table, and fix any shared-helper cost (keep only if green and at least 15% faster on two specs).

## Findings (2026-12-21, PC short lane, 4 runs, all 5 specs green)

No shared helper is a fixed wait or intro-stepping cost, so no fix shipped (a fix needs 15% on two specs). Phase table (ms):

| phase | ms |
|---|---|
| demo goto / canvas wait | 80-190 / 100-280 |
| demo waitForArena (boot, preload) | 1080-1840 |
| intro `step(91)` + place | 15-75 |
| menu path: `Fight!` click (lazy arcade chunk, match start) + waitForArena | 530-1520 + 1160-1400 (about 2.7 s) |
| each `step()` evaluate | 10-125 |
| `defence()` (2 rAF + eval) | 440-1330 with defence fx up; 55 with reduced motion |
| `parry()` (1 try usually) | 820-1680, nearly all `defence()` frame waits |
| second `page.goto` in the same page after a played match (test 4) | 6281 and 8651 |

Per-test totals over 4 runs: T1 6.5-9.6 s, T2 11.3-12.8 s, T3 3.9-4.8 s, T4 11.8-15.8 s, T5 11.0-13.0 s. Run-to-run noise is about plus or minus 3 s (shared PC).

Conclusions:
- Boot plus waitForArena is 1.2-1.8 s; a menu-started match costs about 2.7 s more than the demo (the lazy chunk is in `Fight!`).
- Biggest sink is rendering frames under SwiftShader with the defence fx up: each rAF takes 200-650 ms, and `defence()` waits 2 frames per call (the specs call it 10+ times per test). Reduced motion drops it to about 30 ms per frame. Candidate: have the test read `arena.defence()` straight after a manual step (the view tick ran in the step) instead of waiting 2 rAF, or add a hook that flushes the view tick synchronously. Needs a check that the view state is updated by `step`, not by the render loop.
- The second `page.goto` of test 4 (reduced motion) costs 5-9 s; an about:blank hop or `page.close` + `newPage` only moves the cost (test total unchanged), so it is live-game teardown or fresh-page boot under load, not the navigation. Candidate: split `trails` out of test 4 into its own test (test 2 already covers the trails path; reduced motion only needs the trails count 0).
