---
status: done
priority: medium
added: 2026-12-12
---

# Unit tests for tools/sim/stun-lock

## Problem

tools/sim/stun-lock.ts had no unit tests, and measureStunLock was not exported.

## Proposed fix

Export measureStunLock (no behaviour change) and cover it plus the CLI argument errors.

## Test

tests/repo/stun-lock-tool.test.ts (7 tests, about 9 s).
