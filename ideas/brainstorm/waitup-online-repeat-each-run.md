---
status: idea
added: 2026-11-30
priority: medium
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
- 2026-11-30 OPEN slice attempt (router, `--repeat-each 5` of online-result.spec.ts): PC job 20261130-122654-short-fb2561 queued behind short-d2dcfd, ran 1738 s, died with exit 95 and no Playwright JSON report (output.log only queue lines); PC load 36. No trace.zip, no result, so no diagnosis; not rerun on the other machine (rules). `e2e ran on: PC (job 20261130-122654-short-fb2561, short lane) -> exit 95`.
- Code read: the three reds wait on fixed-budget polls with no fixed sleeps (startMatch `#quickMenu` 30 s, `runTicks` 30 s, stall-timeout line 60 s); the sim advances only while the page renders, so at PC load 24-60 SwiftShader frames starve. Consistent with load, not a spec race. No spec change made. Next: rerun when PC load is normal, and use `--repeat-each 2` per test so the job stays short.
