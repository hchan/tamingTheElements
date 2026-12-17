---
status: done
added: 2026-12-16
priority: medium
size: S
---

# online-result.spec.ts:166 "Connection lost" in the nightly full run (not reproduced)

Nightly full e2e (job raw-20261215-232452-full-1e8aff, sha d2d4b1c): `tests/e2e/online-result.spec.ts:166` "both pages end a short match and the relay records it agreed" showed `Connection lost. The match ended with no winner.` (CONNECTION_LOST_TEXT, `netStatusText('forfeit','timeout')`, src/game/app/online-quick-model.ts:83) on both pages.

## Findings (2026-12-16)
- The spec uses the in-repo RelayCore behind Playwright interception of a placeholder host (`relay.example.invalid`), no live relay: not server-side. The clock is real (`Date.now()`), so the relay and both pages are starved together under load.
- Reran the whole spec on main (d6a9e22) through the router, PC: 8 of 8 passed, exit 0 (job raw-20261216-081351-short-45cb0d; PC health during run: load1 avg 21.2, max 24.1 on 12 cores). Test 166 took 55.9 s, the slowest single-match tests about 45-58 s, chat test 3.2 min.
- Nightly job logs were not on the Mac, so the red's own timings were not available.
- Hypothesis (unverified): a stall/forfeit timeout fires when two SwiftShader pages plus the in-process relay are starved during the full-suite run. Both pages forfeiting at once points at a shared stall (the test process, which runs the relay, was starved), not at one dead client.

## Next
- Fetch the nightly job's results (test-results, output.log, health.csv) and check load at the failing minute.
- If load-caused, either have the spec pause the relay clock or tolerate the stall, or record it in known-red as load-flaky. Needs a repeat-run baseline under load before any edit.

## Closed (2026-12-17)
Duplicate of red-online-result-agreed (same spec, same Connection lost text, not reproduced: 8 of 8 green); tracked there.
