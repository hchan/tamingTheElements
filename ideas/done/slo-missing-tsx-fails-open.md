---
status: done
added: 2026-12-01
sim: no | size: small | blocked-by: none
---

# SLO push stage reports ok when the tsx binary is missing

In the slo-check push stage a missing `tsx` binary makes the probe return undefined, which is reported as "not checked" with status ok.
That fails open: an unrunnable check looks healthy. Follow-up to `slo-fail-closed`.
Fix: report "unknown", which maps to at least warn; add a test with the binary missing.

## Done (2026-12-01)

`diagnoseExit` in tools/ci/slo-check.ts now returns 22 (unknown) when `node_modules/.bin/tsx` is missing, as on the timeout path, so the push stage is warn.
Evidence: new test in tests/repo/slo-check.test.ts passes with the change (9/9) and fails with `tools/ci/slo-check.ts` reverted to main (1 failed, 8 passed).
