---
status: done
added: 2026-12-01
---

# a hung pc-gate tick holds the tick lock for hours

## Problem

A tick hung 4 h 38 min on a tar upload pipe and missed 5 hourly slots. The lease already expired at 10 min, but the hung holder was never killed.

## Proposed fix

Done: tools/ci/tick-lock.ts kills a live holder whose lease is reclaimable (process group, else pid) and logs one line; uploadTar in tools/gpu-queue/client.ts bounds the submit-raw upload (UPLOAD_TIMEOUT_MS, 5 min) and kills ssh and tar.
Not done: tools/ci/pc-remote.ts `upload` (legacy path) has no timeout (still open).
Done (slice 2): the cancel-stale path asks the server (`jobState`) first: only `queued` is cancelled, `running` counts a 45 min cap from its first sighting (`runningSince`), a job the server no longer lists is recorded not-run, a final one is collected.

## Test

tests/repo/tick-lock.test.ts, tests/repo/pc-gate-never-cancel-running.test.ts.
