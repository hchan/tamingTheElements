---
status: done
added: 2026-11-29
sim: no
size: small
---

# Nightly precheck output shows passes, not the failure

`pnpm nightly:status` prints the tail of the `gate:commit` precheck at c4cabb0 (result FAIL). The shown tail is a column of green vitest lines, so the reason for FAIL is not visible.

Work: in tools/ci/nightly-precheck.ts keep the first failing stage name and the lines containing FAIL/Error (about 15 lines) instead of the plain tail, and print them in nightly-status.ts. Test with a sample log (passes then one failure).

Files: tools/ci/nightly-precheck.ts, tools/ci/nightly-status.ts, a test.

## Findings: already shipped

Shipped by bf74efdbd: `failureLines` in tools/ci/nightly-precheck.ts keeps failure lines (colour codes stripped) instead of the plain tail. Verified 2026-11-29.
