---
status: done
added: 2026-11-28
---

# Verify `gpu:wait` and the nightly watcher across Mac sleep

Unverified: `gpu:wait` (tools/gpu-queue/jobs.ts) gives up after 10 consecutive unreachable polls and exits on any other CtlError; the watcher retries only exit 94 and treats everything else as "ended" (collect-and-fix then attaches and has its own 04:30 retry). Run `pm`-style test by day: start a long cpu-lane job, `pmset sleepnow` for 10 min, check the watcher resumed (`nightly-watch.log`) and no spurious early collect. If gpu:wait exits 1 on a post-wake ssh failure, make `wait` treat unreachable after wake as retryable with a longer budget (tools/gpu-queue/jobs.ts). S.

Shipped (2026-11-28, nightly-watch-live-sleep-test): `gpu:wait` now retries unreachable polls for TTE_JOBS_UNREACHABLE_MS (default 15 min) instead of 10 polls, then exits 94; other errors still stop at once; fake-ssh tests in tests/repo/gpu-jobs-cli.test.ts. Still owed: the real `pmset sleepnow` daytime check.

Note (2026-11-29): the only remaining item is tracked in [nightly-watch-sleep-manual-check](../brainstorm/nightly-watch-sleep-manual-check.md) (owner-run daytime `pmset sleepnow` check). This file stays here.

Closed (2026-11-29): code and offline tests are shipped and present (tools/gpu-queue/jobs.ts, tests/repo/gpu-jobs-cli.test.ts); the real sleep check lives on in nightly-watch-sleep-manual-check.
