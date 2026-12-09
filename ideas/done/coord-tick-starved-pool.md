---
status: done
added: 2026-12-02
---

# coord:tick flags a starved pool and names the scout step

## Problem

coord:tick did not flag a starved builder pool or say what to do about it.

## Proposed fix

tools/ci/coord-tick.ts now flags a starved pool and names the scout step; docs/OPTIMISTIC-CI.md was updated to match.

## Test

tests/repo/coord-tick.test.ts gained a starved-pool case.
