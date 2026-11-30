---
status: idea
added: 2026-11-30
---
# Run waitUp online e2e specs with --repeat-each

The online specs that use `waitUp` (tests/e2e/support/wait-up.ts) were changed but never run with `--repeat-each` for flakiness. Run them offline/mocked only (no live relay) via the router, report pass counts, fix only clear small flakes.

## Findings (2026-11-30)

Ran chat-screenshot, online-lobby-live, online-p2-action-bar, online-quick, online-result with `--repeat-each 5` via the router (PC job 20261130-105917-full-70cac3, full lane, commit c142f7c, offline/mocked): 57 passed, 3 failed, exit 1, 49m36s. Health: load1 avg 23.7, max 61.5 on the PC during the run.

All 3 reds are in tests/e2e/online-result.spec.ts (the other four specs: all repeats green):
- :175 "both pages end a short match..." `#quickMenu` hidden after 30 s.
- :273 "Opponent gone after the stall timeout..." `#quickMenu` hidden after 30 s (repeat2).
- :251 "a tab hidden ... still ends agreed" sim advanced 300 ticks, expected >= 318.

Cause not clear (looks like CPU load/timing on the PC rather than waitUp itself); not fixed here.

## Progress
- DONE slice: repeat-each x5 run, results recorded above
- OPEN slice: diagnose the online-result.spec.ts flakes (trace.zip in the job out dir; rerun each alone with --repeat-each under normal load first)
