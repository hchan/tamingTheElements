---
status: done
added: 2026-12-02
---

# A one-spec -g e2e run is routed to the full lane

## Problem

`pnpm e2e -- tests/e2e/status-fx.spec.ts -g "veiled Echo"` (3 tests) went to the PC full lane on 2026-12-01. `pickLane` in tools/ci/e2e-route-lanes.ts returned `full` whenever the Playwright counter returned undefined (`n === undefined`), even for a named spec file. A known count of 3 already picks short (verified with a fake counter), so the full lane came from the count-failure fallback.

## Proposed fix

When the count is unknown, fall back on the named spec files (each estimated at 15 tests, times the repeat count) and pick short when that is within 150; an unbounded run stays full.

## Test

tests/repo/e2e-route-lanes.test.ts: count 3 -> short; failing counter with one spec file -> short (fails before the fix); no spec or --repeat-each 50 -> full.
