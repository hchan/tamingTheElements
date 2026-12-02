---
status: idea
added: 2026-12-01
sim: no
size: S
blocked-by: after the 02:00 push
---

# nightly-diagnose-slot treats exit 22 as "nothing to do"

## Problem

After branch `nightly-diagnose-corrupt-status-alone-red`, `pnpm nightly:diagnose` exits 22 (unavailable) on an unreadable or corrupt
status file. `tools/ci/nightly-diagnose-slot.ts` returns straight away for any code other than 20 or 21, so at 05:00 a corrupt status
file skips the fix loop (`nightly-fix.ts run --resume-night`) and the night stays unpushed with no alarm beyond the exit code.

## Proposed fix

The slot treats 22 as red-but-actionable: run the fix loop (it rewrites the status), or at least write a loud line to the notify log
and the slot status file. Keep 0 and 21 as no-ops.

## Test

A unit test of the slot with a stubbed diagnose returning 22 expects the fix loop (or the alarm) to be invoked; it fails today because the slot returns early.
