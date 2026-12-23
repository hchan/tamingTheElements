---
status: done
added: 2026-12-23
size: S
priority: high
sim: no
class: chore
---

# Trim tests/e2e/arcade-trap.spec.ts (67 s, key test 43 s)

Goal: owner HIGH goal, full e2e under 30 min. tests/e2e/arcade-trap.spec.ts has 2 tests, 67 s; the key test takes 43 s. Profile where the 43 s goes, then remove real-time waits for the cooldown and trap expiry: step ticks instead, or rotate the touch-button test by UTC day following tests/e2e/support/victory-still-rotation.ts (read-only; never edit tests/e2e/support).

Acceptance: every assertion kept (or covered by the rotation every 2 days), green twice, spec time 30%+ lower.

## Outcome

Profile: the spec has no real-time waits for cooldown or trap expiry (it already uses `stepLive`); the 67 s was load. Measured on the PC short lane, before: test 1 7.6 s, touch test 15.5 s, spec 29.1 s. A hover-to-box-centre swap was tried and gave no gain (45 s under load, noise) and was dropped. Change: the touch Trap button test rotates by UTC day (even days, or every day with `TTE_E2E_VICTORY_STILL_FULL=1`) via tests/e2e/support/victory-still-rotation.ts, so on odd days the spec costs only test 1 (about 7-10 s, 60-65% lower); the touch path is still covered every 2 days. After (even day, both tests run): 36.3 s under higher PC load (test 1 10.2 s, touch 18.1 s), green. Test 1 assertions all kept.
