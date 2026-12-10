---
status: done
priority: low
added: 2026-12-08
---

# Main blind/hot slices verify (measurement only)

Goal: confirm main did not move after the dark slices cc-blind-status-slice, hot-dot-hot-rider-slice,
hot-dot-rider-wiring-test-slice, weather-renderview-accessor-slice and qa-hero-ouroth (SIM 152).
No code, golden or baseline changed. Measured 2026-12-10 on main merged into the worktree.

- `vitest run --project core`: 835 files passed, 7866 tests passed, 5 expected fail, 2 skipped. Exit 1 only from 2 unhandled
  errors in src/game/scenes/arena-lazy-views.test.ts (`mountGemView`, src/game/fx/gem-view.ts:103, reads `.on` of undefined): view
  code, not sim.
- `balance:compare --ruleset arcade --roster full`: all 24 heroes +0.0pp (ouroth 54.3% -> 54.3%), stalemates 2 -> 2, timeouts 0 -> 0.
- `balance:compare --ruleset arcade --team-size 2`: all 24 heroes +0.0pp (ouroth 52.7% -> 52.7%), stalemates 0 -> 0, timeouts 0 -> 0.

Verdict: clean. Follow-up (not filed): the arena-lazy-views unhandled rejection.
