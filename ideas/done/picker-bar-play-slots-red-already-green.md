---
status: done
added: 2026-11-29
---

# picker-bar "Play: the three slots and the first tile row are above the bar at scroll 0" is green on main

The nightly e2e red for this test did not reproduce. On 2026-11-29 `pnpm e2e -- tests/e2e/picker-bar.spec.ts` on main (worktree HEAD `5a60d3158`, PC snapshot `6b69ad9`) passed 13 of 13, including this test at 1280x720, 1920x1080, 1024x768 and 800x600.

`e2e ran on: PC (job 20261129-080639-full-99e4fe, full lane) -> exit 0`

Treat the nightly red as already fixed or flaky (no src/ui change made). If it returns, capture the viewport and the failing `need(slot).bottom` / `need(tile).bottom` versus `need(bar).top` numbers from the nightly report before changing layout. The earlier runs of this check were queued for about an hour behind busy PC lanes ("PC busy: lock wait timed out"); that is a router/lane issue, not a spec result.

Second check on main 61f3359f8 (2026-11-29, a later run): 13 of 13 passed again.
`e2e ran on: PC (job 20261129-082246-full-939684, full lane) -> exit 0`. Not in tools/ci/known-red.json, so no change there. Closed as not reproducible.
## Progress
2026-11-29: closed. Three more repeat runs of `pnpm e2e -- picker-bar.spec.ts` on main bb1808262 all passed 13 of 13 (PC short lane, jobs 20261129-083546-short-459249, 20261129-084241-short-6424dd, 20261129-085508-short-325582; exit 0). No src change; reopen with the failing viewport and bottom/top numbers if the nightly red returns.
