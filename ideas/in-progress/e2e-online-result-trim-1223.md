---
status: in-progress
added: 2026-12-23
priority: high
class: chore
---

# Trim tests/e2e/online-result.spec.ts wall time by 40%

sim: no | size: small | blocked-by: none

Cut the spec's wall time (durations table says 501 s) by at least 40% without losing regression coverage: share one two-page match between cases that only differ in assertions, and rotate the non-pinned heavy cases by UTC day (escape `TTE_E2E_ONLINE_RESULT_FULL=1`). The known-red case (peer gone) stays every day.
