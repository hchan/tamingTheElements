---
status: idea
added: 2026-12-01
---

# a hung pc-gate tick holds the tick lock for hours

## Problem

A tick hung 4 h 38 min on a tar upload pipe and missed 5 hourly slots. The lease already expired at 10 min, but the hung holder was never killed.

## Proposed fix

Done: tools/ci/tick-lock.ts kills a live holder whose lease is reclaimable (process group, else pid) and logs one line; uploadTar in tools/gpu-queue/client.ts bounds the submit-raw upload (UPLOAD_TIMEOUT_MS, 5 min) and kills ssh and tar.
Not done: (1) tools/ci/pc-remote.ts `upload` (legacy path) has no timeout; (2) the "already executing" check (pc-gate.ts cancel-stale) still waits 120 min when the server shows the job neither running nor queued; trust the server state and collect as not-run.

## Test

tests/repo/tick-lock.test.ts.
