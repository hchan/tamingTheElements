---
status: done
added: 2026-12-01
---

# One poll loop per PC job

## Problem

A PC job could be polled by more than one loop at a time.

## Proposed fix

tools/gpu-queue/client.ts now has a single-flight waitRaw with a 10 s poll while queued and an abort path.

## Test

tests/repo/gpu-jobs-cli.test.ts (extended).
