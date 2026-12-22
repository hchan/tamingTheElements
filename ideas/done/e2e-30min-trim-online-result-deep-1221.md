---
status: done
added: 2026-12-21
size: S
priority: high
sim: no
class: process
---

# e2e 30 min: deep trim of tests/e2e/online-result.spec.ts

Goal: 2.5 min solo or less (now about 4.75 min) without dropping assertions. Find where time goes, use fast-forward or manual-step hooks where assertions are about the result view, boot both peers in parallel, shorten matches.

## Outcome

Kept; 2.8 min solo, short of the 2.5 min goal (about 46% under the 5.2 min before). Findings (measured on the PC): setup is only about 1.3 s (parallel peer boot saved little: 5.2 to 4.6 min); the time is the lockstep sim itself, which two SwiftShader pages run at about 7-13 Hz with stalls (a probe showed ticks 50 to 82 taking 3 s and 100 ticks taking about 15 s), so a match costs wall time per tick. Online mode has no fast-forward or manual-step hook (lockstep is real time), so none was used. Changes: both peers boot and ready in parallel, MATCH_TICKS 300 to 100, hidden-tab test 20/40 ticks, drop test 40 ticks, gone test stallTicks 250 to 120, chat match 800 to 300 ticks, contexts use a 640x360 viewport (the biggest single win: 3.7 to 2.8 min). All assertions kept.

Runs (PC, short lane; per-test seconds in test order; load1 avg from the router health line):
- BEFORE job 20261221-161406-short-523f39: 5.2 m; 1.4 m, 35.3, 42.0, 31.2, 29.0, 1.4 m (load 11.4)
- parallel boot only, job 20261221-162254-short-4013c7: 4.6 m (load 10.5)
- ticks cut, default viewport, job 20261221-164752-short-bab4f5: 3.7 m; 52.6, 18.9, 17.8, 25.7, 25.7, 1.3 m (load 11.5)
- AFTER 1 (viewport), job 20261221-170105-short-6dc35b: 2.8 m; 46.0, 22.0, 17.1, 22.0, 12.3, 46.5 (load 11.9)
- AFTER 2 (final, chat 300), job 20261221-170503-short-b5516c: 2.8 m; 47.2, 19.9, 21.8, 23.3, 9.6, 43.6 (load 9.5)

Next lever if 2.5 is still needed: lower the online arena's render cost (rendering, not sim, bounds the tick rate); outside this spec.
