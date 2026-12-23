---
status: done
added: 2026-12-23
priority: medium
size: S
sim: no
class: process
---

# Nightly load retry reruns only the timed-out test files

Measured 2026-12-23 04:02: 4 tests timed out at 240 s under load about 129, while the two files run alone take 13.1 s. `gateWithLoadRetry` (tools/ci/nightly-gate-load.ts) reruns the whole gate:commit. Rerun only the timed-out files (`vitest run <files>`, paths from the FAIL lines); the night is green only if that rerun passes and the first run's only failures were those timeouts. Keep the "load-induced timeout" label when the rerun is red.

## Outcome

`gateWithLoadRetry` takes an optional `runFiles` runner; nightly-push passes `vitest run <timed-out files>`. Tests: tests/repo/nightly-gate-load.test.ts and tests/repo/nightly-push.test.ts.
