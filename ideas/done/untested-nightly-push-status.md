---
status: done
priority: medium
added: 2026-12-12
---

# Unit tests for nightly-push-status

## Problem

tools/ci/nightly-push-status.ts had no direct unit tests.

## Proposed fix

Cover every exported function and branch.

## Test

tests/repo/nightly-push-status.test.ts (37 tests; temp dirs under .scratch/). No bug found.
