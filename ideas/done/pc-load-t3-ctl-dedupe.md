---
status: done
added: 2026-12-01
---

# PC job server dedupe, reaper and top-job admission

## Problem

The PC job server could queue duplicate raw jobs and had no reaper or top-job admission rule.

## Proposed fix

tools/gpu-queue/ctl.py gained raw-dedupe, raw-reap and top-job admission.

## Test

tools/gpu-queue/test_ctl.py.
