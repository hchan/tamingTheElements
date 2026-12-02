---
status: done
added: 2026-12-02
---

# Pin failingLocations in the PC gate notice

## Problem

`failingLocations` (tools/ci/pc-gate-notify.ts) builds the first `file:line (+N)` text of the RED notice line; the owner's rule is that a red must show file:line. No test references it directly, so a change to the dedupe, the LOC regex or the `(+N)` count would silently degrade the notice.

## Proposed fix

Add tests/repo/pc-gate-notify-failing-locations.test.ts that calls `failingLocations` with real input shapes (`status.e2e.failing`, `status.failure.detail`) and no source change.

## Test

Cases: empty input returns null; one location is returned plain; three distinct give `first (+2)`; duplicates across e2e.failing and failure.detail count once; a detail line without file:line is ignored. Mutation check: removing the Set dedupe fails the duplicate case.
