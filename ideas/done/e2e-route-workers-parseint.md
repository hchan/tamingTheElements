---
status: done
added: 2026-12-01
---

# e2e-route --workers accepts 2.5 via parseInt

## Problem

`--workers` was parsed with parseInt in tools/ci/e2e-route-args.ts, so `2.5` became 2 and `3abc` became 3; the Number.isInteger check after it could never reject anything.

## Proposed fix

Accept the value only if it matches /^\d+$/ and is at least 1; otherwise throw the existing UsageError.

## Test

tests/repo/e2e-route-args.test.ts rejects `2.5` and `3abc`, accepts `2`; the new assertions failed on the old code.
