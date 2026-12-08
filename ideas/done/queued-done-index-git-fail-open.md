---
status: done
added: 2026-12-01
source: scout-c4-refill4
---

# queuedDoneIndex fails open on a git failure

`tools/ci/pool-done.ts` `queuedDoneIndex` returned an empty map when git failed, so every idea read as "not done" with no signal. Make it throw a distinguishable `QueuedDoneUnknown`; the checker warns once ("UNKNOWN") instead of staying silent.

Done 2026-12-01: queuedDoneIndex throws QueuedDoneUnknown on git failure; queuedDoneChecker warns once (UNKNOWN). Test: tests/repo/pool-check-next-batched.test.ts.
