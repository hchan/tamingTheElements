---
status: done
added: 2026-11-29
---

# Clear known-red entries once verified green on main

`tools/ci/known-red.json` entries whose fix is merged stay listed until someone verifies them. Check each browser spec with one `pnpm e2e -- <spec>` run through the router on current main, remove only entries that pass, keep the rest with a reason.

## Findings (2026-11-29, known-red-clear-verified)


Verified 2026-11-29 on main 3e47c9e0e with `pnpm e2e -- status-ring responsive roster24-shot` (PC, job 20261129-092442-short-9799d7): 50 passed, 1 flaky.
- Removed: responsive menu/help/garrison/battle fit (passed), roster24-shot cast shots (passed), status-ring freeze and daze plates load lazily (passed first try).
- Kept: status-ring "draw, stack and clear" (failed attempt 1 on the PC, passed on retry: still flaky; idea pc-job-waiter-pkill-kills-holder-browser is unproven).
