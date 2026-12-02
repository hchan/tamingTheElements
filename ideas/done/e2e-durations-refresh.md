---
status: done
added: 2026-12-02
---

# Re-record e2e durations from the newest complete nightly

## Problem

tools/ci/e2e-durations.json was stale (roster24-shot recorded at 30 s, really 428 s), which skewed the touched-spec tier budgets.

## Proposed fix

Re-recorded tools/ci/e2e-durations.json from the 2026-11-29 full nightly (599 tests); specs absent from that run keep their old entries and three removed specs were dropped.

## Test

No new test; the merge changed the data file only (7c7e5b0e3).
