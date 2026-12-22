---
status: done
added: 2026-12-21
size: S
priority: high
sim: no
class: process
---

# Trim tests/e2e/arcade-defence.spec.ts by 30% or more (e2e 30 min target)

Five tests, 52 s corrected wall share in the nightly; the test at line 154 hit a goto timeout in a loaded run. Cut wall time by 30% or more without dropping an assertion (batch per-tick loops, fewer rAF waits, shorter fixed waits). Keep only if green and measured.

## Attempt 2026-12-21 (reverted)
- Before: 5 passed, 58.8 s (tests 7.9 / 10.8 / 4.4 / 12.6 / 13.2 s), PC job 20261221-161548-short-7e1996, load1 9.5.
- Tried: `trails()` via the arenaDemo page with `&hero=sindarosa&foe=pax` instead of a second menu boot (about 4-5 s saved per trails check, two of them). After-run (PC job 20261221-162509-short-dbcaf2, load1 9.3): red, `d.projectiles` was 0 in both trails checks (lines 134 and 150), so the demo does not fire Sindarosa's Fire Blast the way the menu match does. Reverted.
- Even if it had worked the cut is about 9 s of 59 (about 15%), under the 30% goal. Time is dominated by 6 page boots (about 4-8 s each); steps and defence() waits are small. Further cut needs fewer boots (a shared page across tests, a known dead end) or a lighter menu-match boot.

## Outcome

Closed without a cut (2026-12-22). Re-measured on main d099db4 (with the merged frames skip), quiet PC, load1 9.5: 5 passed, 57 s (8.0 / 11.1 / 4.1 / 13.8 s plus the touch test), PC job 20261222-094351-short-898781. Baseline 58.8 s, so the cut is about 3%, not 30%. The 2m05s to 1m19s gain was on a loaded PC only. Wall time is six page boots; a further cut needs a lighter menu-match boot, which is outside this spec.
