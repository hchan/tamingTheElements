---
status: done
added: 2026-12-02
---

# Nightly precheck retry uses OS clock offset

## Problem

`submitRetry` in tools/ci/nightly-e2e.ts called `decidePrecheckRetry` without `localOffsetMin`, so it used offset 0 and the 02:00 retry cutoff was an hour off when Node's tz data and the OS disagree.

## Proposed fix

Add an optional `Deps.localOffsetMin` (real deps: `osOffsetMin(osLocalMinutes(), new Date())`) and pass it to `decidePrecheckRetry`. Done.

## Test

tests/repo/nightly-e2e-retry-offset.test.ts: at Node 01:30 with the OS 60 min ahead the retry stops ("past 02:00"); with offset 0 it retries. Fails without the change.
