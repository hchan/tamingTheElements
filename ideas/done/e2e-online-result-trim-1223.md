---
status: done
added: 2026-12-23
priority: high
class: chore
---

# Trim tests/e2e/online-result.spec.ts wall time by 40%

sim: no | size: small | blocked-by: none

Cut the spec's wall time (durations table says 501 s) by at least 40% without losing regression coverage: share one two-page match between cases that only differ in assertions, and rotate the non-pinned heavy cases by UTC day (escape `TTE_E2E_ONLINE_RESULT_FULL=1`). The known-red case (peer gone) stays every day.

## Outcome

Before (main de29d0e, job raw-20261223-074857-short-b7c94d): 6 tests, 182 s of test time, job 195 s (durations table's 501 s was stale). Change: binary-frame case folded into the socket-drop case (one match, binary relay frames); drop+binary, hidden-tab and chat cases rotate by UTC day (tests/e2e/support/online-result-rotation.ts, picker tested in tests/repo/e2e-online-result-rotation.test.ts); core (agreed + Play again) and peer-gone (known-red) run daily; `TTE_E2E_ONLINE_RESULT_FULL=1` runs all.

After, on a chat day (the heaviest, job raw-20261223-075514-short-b9ad51, 3392cb1): 3 passed, 2 skipped, test time 145 s, job 156 s (-20%). Estimated from the before timings: drop+binary day about 98 s and hidden day about 103 s (-45%); mean over the 3-day cycle about 110 s (-40%). Only the chat day was measured.

Re-measured after the srcTests sync (spec tests/e2e/online-result.spec.ts, job raw-20261223-124439-short-1b4fcb, chat day): 3 passed, 2 skipped, 2m17s job (was 195 s before; table 501 s stale), srcTests 6 -> 5 in tools/ci/e2e-durations.json.
