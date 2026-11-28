---
status: idea
added: 2026-11-28
---

# Verify `gpu:wait` and the nightly watcher across Mac sleep

Unverified: `gpu:wait` (tools/gpu-queue/jobs.ts) gives up after 10 consecutive unreachable polls and exits on any other CtlError; the watcher retries only exit 94 and treats everything else as "ended" (collect-and-fix then attaches and has its own 04:30 retry). Run `pm`-style test by day: start a long cpu-lane job, `pmset sleepnow` for 10 min, check the watcher resumed (`nightly-watch.log`) and no spurious early collect. If gpu:wait exits 1 on a post-wake ssh failure, make `wait` treat unreachable after wake as retryable with a longer budget (tools/gpu-queue/jobs.ts). S.
