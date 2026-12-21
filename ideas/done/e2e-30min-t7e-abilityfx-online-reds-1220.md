---
status: done
added: 2026-12-20
priority: high
class: bug
---

# ability-fx:124 and online-result:262 reds in the 4-worker important-tier run

Both failed once and passed on retry in the PC run of sha 33f3d4b (load flakes, not product bugs; nothing in src/ui, src/game or src/net was needed).

## Outcome

Specs: tests/e2e/ability-fx.spec.ts:124 (snag pop under the chips) and tests/e2e/online-result.spec.ts:262 (opponent gone after the stall timeout).

- ability-fx:124: hit the 60 s test timeout at 4 workers (the retry passed at 53 s). The 6-step loop re-measured the canvas boundingBox on every step on top of two page round trips; the box is now measured once, outside the loop. A first attempt that merged the two probes into one evaluate returned no `pops` on the PC and was reverted. Same assertions, same budget.
- online-result:262: `runTicks(a, 75)` before the drop saw only 21 ticks in 30 s (two starved lockstep pages). The test needs a mid-match drop and the stall timeout, not 75 ticks; now 30 ticks (state poll, no new wait or timeout).

Verification: before run exit 95 (PC busy, 1200 s queue wait, no Mac fallback); after run recorded in the report. No e2e-durations srcTests change needed (no tests added; the three repo guards pass).
