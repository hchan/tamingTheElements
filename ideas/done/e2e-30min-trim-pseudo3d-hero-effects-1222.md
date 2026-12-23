---
status: done
added: 2026-12-22
priority: high
size: S
sim: no
class: process
---

# Trim tests/e2e/pseudo3d-hero-effects.spec.ts wall time

Owner's top priority is a full e2e run of 30 min or less. e2e-durations.json records 177 s for 4 tests (may be stale). Baseline on the PC first; if under 60 s or fixed sim time, record numbers and stop. Else merge arcade boots, cut per-frame round trips, keep every behavioural assertion.

## Outcome (not met, spec reverted)

Measurements on the PC, one run each (not two): baseline ebac3c3, job raw-20261223-002416-short-e132fb, load1 avg 10.0: 40.3 + 12.4 + 11.9 + 9.7 = 74.3 s summed test time (86 s job). Attempt 9272914 (flip test merged into the super test's arena boot, fade wait stepped 4 ticks per frame), job raw-20261223-003057-short-fa5419, load1 avg 9.0: 43.7 + 13.5 + 14.2 = 71.4 s, about 4% less, inside run noise and under the 15% bar. Shots are already SHOT_DIR-only. The time is arena boots (about 8-10 s each) plus per-frame render waits on SwiftShader; the super test's 40 s is render-frame loops that need real frames. The 177 s in e2e-durations.json is stale (now about 74 s). Left in brainstorm.
