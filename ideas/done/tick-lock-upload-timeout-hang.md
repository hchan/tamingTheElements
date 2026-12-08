---
status: done
added: 2026-12-02
---

# tick-lock uploadTar timeout test hangs 240 s on the PC despite the kill-timeout fix

## Problem

uploadTar in tools/gpu-queue/client.ts could hang on timeout.

## Proposed fix

Wait on the tar exit instead of close and destroy its stdout on timeout (tools/gpu-queue/client.ts).

## Test

Adjusted tests/repo/tick-lock.test.ts.
