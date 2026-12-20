---
status: done
class: process
added: 2026-12-20
priority: high
---

# Nightly watcher collects a plain red job

Measured 2026-12-20: job raw-20261220-060008-full-ff3c0d ended `job end rc=1` (1 failed, 389 passed). `gpu:wait` exits with the job's own rc, so
`tools/ci/nightly-watch.ts` treated exit 1 as an unexpected wait error and left the run uncollected until the 02:00 job.

Fix: after the retries, `jobEnded` asks `pnpm gpu:list --all` for the job state; failed or done collects once, anything else (running, unknown, list failure) keeps the old not-collecting behaviour.
Tests: tests/repo/nightly-watch-exit-handling.test.ts.
